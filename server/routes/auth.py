import re
import unicodedata
import logging
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from db.connection import get_db
from services import geoip, notifier, oss_storage
from services.auth_tokens import assert_same_user, create_session, current_user_id
from services.storage_paths import avatar_key
from utils.data_source import normalize_source_type
from utils.mongo_ids import id_filter
from utils.id_generator import avatar_id, user_id
from utils.mongo_ids import id_filter

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger(__name__)

_MAX_AVATAR_BYTES = 25 * 1024 * 1024


class LoginRequest(BaseModel):
    phone: str
    sourceType: Literal["human", "ai_test"] = "human"


class UpdateProfileRequest(BaseModel):
    nickname: str


def _normalize_nickname(value: str) -> str:
    nickname = " ".join(value.split())
    if not 1 <= len(nickname) <= 24:
        raise HTTPException(400, "昵称长度应为 1–24 个字符")
    if any(unicodedata.category(char) == "Cc" for char in nickname):
        raise HTTPException(400, "昵称包含不支持的字符")
    return nickname


def _avatar_content_type(data: bytes) -> str | None:
    """按文件签名识别允许的头像类型，不信任扩展名或浏览器 MIME。"""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def _avatar_url(user: dict) -> str | None:
    if not _avatar_read_key(user):
        return None
    version = user.get("avatarVersion", 0)
    return f"/api/auth/avatar/{user['_id']}?v={version}"


def _avatar_read_key(user: dict) -> str | None:
    return (user.get("avatar") or {}).get("thumbnailKey") or user.get("avatarKey")


def _avatar_keys(user: dict) -> list[str]:
    avatar = user.get("avatar") or {}
    keys = [avatar.get("originalKey"), avatar.get("thumbnailKey"), user.get("avatarKey")]
    return list(dict.fromkeys(key for key in keys if key))


async def _delete_avatar_keys(keys: list[str], user_id_value: str) -> None:
    for key in keys:
        try:
            await oss_storage.delete_async(key)
        except Exception:
            logger.warning("头像 OSS 对象清理失败: user=%s key=%s", user_id_value, key, exc_info=True)


@router.post("/login")
async def login(req: LoginRequest, request: Request):
    if not re.match(r"^1\d{10}$", req.phone):
        raise HTTPException(400, "请输入正确的手机号")

    now = datetime.now(timezone.utc)
    user = await get_db().users.find_one({"phone": req.phone})
    if not user:
        nickname = f"User{req.phone[-4:]}"
        uid = user_id()
        source_type = req.sourceType
        ip = geoip.client_ip(request)
        await get_db().users.insert_one({
            "_id": uid,
            "phone": req.phone,
            "nickname": nickname,
            "sourceType": source_type,
            "createdAt": now,
            "lastLoginAt": now,
            "signupIp": ip,
            "signupRegion": geoip.region_of(ip),
        })
        user = {
            "_id": uid,
            "phone": req.phone,
            "nickname": nickname,
            "sourceType": source_type,
        }
        await notifier.record_user_registered(uid, nickname, req.phone, source_type, ip)
    else:
        source_type = normalize_source_type(user.get("sourceType"))
        await get_db().users.update_one(
            {"_id": user["_id"]},
            {"$set": {"lastLoginAt": now, "sourceType": source_type}},
        )

    uid = str(user["_id"])
    token = await create_session(uid)
    stored_prefs = user.get("practicePreferences")
    return {
        "userId": uid,
        "phone": req.phone,
        "nickname": user["nickname"],
        "avatarUrl": _avatar_url(user),
        "sourceType": source_type,
        "practicePreferences": stored_prefs if _valid_practice_preferences(stored_prefs) else None,
        "token": token,
    }


# 练习偏好（难度/目的）：按用户存服务端，跨设备一致；前端 localStorage 只是缓存
PRACTICE_LEVELS = {"beginner", "daily", "advanced", "challenge"}
PRACTICE_PURPOSES = {"travel", "work", "ielts", "toefl", "dailyLife"}


class PracticePreferencesRequest(BaseModel):
    userId: str
    level: str
    purpose: str


def _valid_practice_preferences(prefs: object) -> bool:
    return (
        isinstance(prefs, dict)
        and prefs.get("level") in PRACTICE_LEVELS
        and prefs.get("purpose") in PRACTICE_PURPOSES
    )


@router.get("/practice-preferences")
async def get_practice_preferences(
    userId: str = Query(...),
    token_user_id: str = Depends(current_user_id),
):
    """读当前用户练习偏好；未设置返回 404，前端据此出首次选择。"""
    assert_same_user(userId, token_user_id)
    user = await get_db().users.find_one(
        id_filter(token_user_id), {"practicePreferences": 1}
    )
    prefs = (user or {}).get("practicePreferences")
    if not _valid_practice_preferences(prefs):
        raise HTTPException(404, "尚未设置练习偏好")
    return {"level": prefs["level"], "purpose": prefs["purpose"]}


@router.put("/practice-preferences")
async def save_practice_preferences(
    req: PracticePreferencesRequest,
    token_user_id: str = Depends(current_user_id),
):
    """保存练习偏好（服务端事实源）。非法取值 422。"""
    assert_same_user(req.userId, token_user_id)
    if req.level not in PRACTICE_LEVELS or req.purpose not in PRACTICE_PURPOSES:
        raise HTTPException(422, "非法的练习偏好")
    prefs = {"level": req.level, "purpose": req.purpose}
    result = await get_db().users.update_one(
        id_filter(token_user_id),
        {"$set": {"practicePreferences": prefs}},
    )
    if result.matched_count == 0:
        raise HTTPException(404, "用户不存在")
    return prefs


@router.patch("/profile")
async def update_profile(
    req: UpdateProfileRequest,
    token_user_id: str = Depends(current_user_id),
):
    nickname = _normalize_nickname(req.nickname)
    result = await get_db().users.update_one(
        id_filter(token_user_id),
        {"$set": {"nickname": nickname, "updatedAt": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(404, "用户不存在")
    return {"userId": token_user_id, "nickname": nickname}


@router.post("/profile/avatar")
async def upload_avatar(
    avatar: UploadFile = File(...),
    token_user_id: str = Depends(current_user_id),
):
    user = await get_db().users.find_one(id_filter(token_user_id))
    if not user:
        raise HTTPException(404, "用户不存在")

    data = await avatar.read(_MAX_AVATAR_BYTES + 1)
    if not data:
        raise HTTPException(400, "头像文件不能为空")
    if len(data) > _MAX_AVATAR_BYTES:
        raise HTTPException(413, "头像文件不能超过 25 MB")
    content_type = _avatar_content_type(data)
    if not content_type:
        raise HTTPException(400, "头像仅支持 JPG、PNG 或 WebP")

    from services.avatar_images import InvalidAvatarImage, build_avatar_variants

    try:
        variants = build_avatar_variants(data)
    except InvalidAvatarImage as exc:
        raise HTTPException(400, str(exc)) from exc

    asset_id = avatar_id()
    original_key = avatar_key(token_user_id, asset_id, "original")
    thumbnail_key = avatar_key(token_user_id, asset_id, "thumbnail")
    uploaded_keys: list[str] = []
    try:
        await oss_storage.upload_bytes_async(original_key, variants.original, "image/jpeg")
        uploaded_keys.append(original_key)
        await oss_storage.upload_bytes_async(thumbnail_key, variants.thumbnail, "image/jpeg")
        uploaded_keys.append(thumbnail_key)
    except Exception as exc:
        await _delete_avatar_keys(uploaded_keys, token_user_id)
        logger.exception("头像上传到 OSS 失败")
        raise HTTPException(502, "头像上传失败，请稍后重试") from exc

    now = datetime.now(timezone.utc)
    version = int(now.timestamp() * 1000)
    try:
        result = await get_db().users.update_one(
            id_filter(token_user_id),
            {
                "$set": {
                    "avatar": {
                        "id": asset_id,
                        "originalKey": original_key,
                        "thumbnailKey": thumbnail_key,
                        "contentType": "image/jpeg",
                        "originalSize": variants.original_size,
                        "thumbnailSize": variants.thumbnail_size,
                        "createdAt": now,
                    },
                    "avatarVersion": version,
                    "updatedAt": now,
                },
                "$unset": {"avatarKey": ""},
            },
        )
    except Exception:
        await _delete_avatar_keys(uploaded_keys, token_user_id)
        raise
    if result.matched_count == 0:
        await _delete_avatar_keys(uploaded_keys, token_user_id)
        raise HTTPException(404, "用户不存在")
    await _delete_avatar_keys(
        [key for key in _avatar_keys(user) if key not in uploaded_keys],
        token_user_id,
    )
    return {
        "userId": token_user_id,
        "avatarUrl": f"/api/auth/avatar/{token_user_id}?v={version}",
    }


@router.delete("/profile/avatar")
async def remove_avatar(token_user_id: str = Depends(current_user_id)):
    user = await get_db().users.find_one(id_filter(token_user_id))
    if not user:
        raise HTTPException(404, "用户不存在")

    await get_db().users.update_one(
        id_filter(token_user_id),
        {
            "$unset": {"avatar": "", "avatarKey": "", "avatarVersion": ""},
            "$set": {"updatedAt": datetime.now(timezone.utc)},
        },
    )
    await _delete_avatar_keys(_avatar_keys(user), token_user_id)
    return {"userId": token_user_id, "avatarUrl": None}


@router.get("/avatar/{avatar_user_id}")
async def read_avatar(avatar_user_id: str):
    """用稳定版本化地址跳转到私有 OSS 的一小时签名 URL。"""
    user = await get_db().users.find_one(id_filter(avatar_user_id))
    key = _avatar_read_key(user or {})
    if not user or not key:
        raise HTTPException(404, "头像不存在")
    return RedirectResponse(
        oss_storage.get_url(key),
        status_code=307,
        headers={"Cache-Control": "public, max-age=3600"},
    )

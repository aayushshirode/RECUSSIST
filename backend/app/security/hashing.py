"""Argon2id password hashing and constant-time HMAC helpers for OTPs and tokens."""

import hashlib
import hmac
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from app.core.config import get_settings

_password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=2,
    hash_len=32,
    salt_len=16,
)


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify plaintext password against stored Argon2id hash."""
    if not plain_password or not password_hash:
        return False
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def password_needs_rehash(password_hash: str) -> bool:
    """Check whether stored password hash parameters should be upgraded."""
    return _password_hasher.check_needs_rehash(password_hash)


def hash_otp(otp_code: str, challenge_token: str) -> str:
    """Compute HMAC-SHA256 digest of a 6-digit OTP bound to its challenge token."""
    settings = get_settings()
    message = f"{challenge_token}:{otp_code}".encode("utf-8")
    key = settings.OTP_HMAC_SECRET.encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def verify_otp_hash(otp_code: str, challenge_token: str, expected_hash: str) -> bool:
    """Constant-time verification of OTP against stored HMAC-SHA256 digest."""
    computed = hash_otp(otp_code, challenge_token)
    return hmac.compare_digest(computed, expected_hash)


def hash_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest for refresh token persistence."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_secure_otp(digits: int = 6) -> str:
    """Generate cryptographically random numeric OTP."""
    upper = 10**digits
    return f"{secrets.randbelow(upper):0{digits}d}"

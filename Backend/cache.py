import json
import logging
import os

import redis
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger("uvicorn.error")
client = redis.from_url(os.environ["REDIS_URL"], decode_responses=True,
                        socket_connect_timeout=1, socket_timeout=1)
TTL = 300  # 5 minutes
PREFIX = "employees:list:"


def make_key(params):
    return PREFIX + json.dumps(params, sort_keys=True)


def get(key):
    try:
        value = client.get(key)
    except redis.RedisError:
        logger.warning("Redis down, cache miss: using database")
        return None
    logger.info("Cache %s: %s", "hit" if value else "miss", key)
    return json.loads(value) if value else None


def save(key, value):
    try:
        client.setex(key, TTL, json.dumps(value))
    except redis.RedisError:
        logger.warning("Redis down, not cached")


def clear():
    try:
        for key in client.scan_iter(PREFIX + "*"):
            client.delete(key)
    except redis.RedisError:
        logger.warning("Redis down, cache not cleared")
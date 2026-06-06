from datetime import date, datetime, time, timedelta
from typing import Optional
import pytz

HOLIDAYS = {(1, 1), (7, 1), (12, 25), (12, 26)}


def utc_now():
    return datetime.now(pytz.UTC)


def start_of_day(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    return pytz.timezone(tz).localize(datetime.combine(dt, time.min))


def end_of_day(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    return pytz.timezone(tz).localize(datetime.combine(dt, time.max))


def start_of_month(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    return pytz.timezone(tz).localize(datetime.combine(dt.replace(day=1), time.min))


def end_of_month(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    last_day = dt.replace(day=1) + timedelta(days=32)
    last_day = last_day.replace(day=1) - timedelta(days=1)
    return pytz.timezone(tz).localize(datetime.combine(last_day, time.max))


def week_range(dt: Optional[date] = None, tz: str = "UTC") -> tuple[datetime, datetime]:
    if dt is None:
        dt = date.today()
    start = dt - timedelta(days=dt.weekday())
    return start_of_day(start, tz), end_of_day(start + timedelta(days=6), tz)


def add_business_days(start: datetime, days: int) -> datetime:
    current = start
    step = 1 if days >= 0 else -1
    remaining = abs(days)
    while remaining > 0:
        current += timedelta(days=step)
        if is_business_day(current):
            remaining -= 1
    return current


def is_business_day(dt: datetime) -> bool:
    return dt.weekday() < 5 and (dt.month, dt.day) not in HOLIDAYS

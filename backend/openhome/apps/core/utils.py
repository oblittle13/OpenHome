from datetime import date, datetime, time, timedelta
from typing import Optional
import pytz


def utc_now():
    return datetime.now(pytz.UTC)


def start_of_day(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    return datetime.combine(dt, time.min).replace(tzinfo=pytz.timezone(tz))


def end_of_day(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    return datetime.combine(dt, time.max).replace(tzinfo=pytz.timezone(tz))


def start_of_month(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    return datetime.combine(dt.replace(day=1), time.min).replace(tzinfo=pytz.timezone(tz))


def end_of_month(dt: Optional[date] = None, tz: str = "UTC") -> datetime:
    if dt is None:
        dt = date.today()
    if isinstance(dt, datetime):
        dt = dt.date()
    last_day = dt.replace(day=1) + timedelta(days=32)
    last_day = last_day.replace(day=1) - timedelta(days=1)
    return datetime.combine(last_day, time.max).replace(tzinfo=pytz.timezone(tz))


def week_range(dt: Optional[date] = None, tz: str = "UTC") -> tuple[datetime, datetime]:
    if dt is None:
        dt = date.today()
    start = dt - timedelta(days=dt.weekday())
    return start_of_day(start, tz), end_of_day(start + timedelta(days=6), tz)


def add_business_days(start: datetime, days: int) -> datetime:
    current = start
    while days > 0:
        current += timedelta(days=1)
        if current.weekday() < 5:
            days -= 1
    return current


def is_business_day(dt: datetime) -> bool:
    return dt.weekday() < 5
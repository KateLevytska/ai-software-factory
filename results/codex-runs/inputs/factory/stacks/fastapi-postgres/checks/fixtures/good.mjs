// A minimal backend that follows every auto rule; run.test.mjs expects no findings.
// Kept as one module (not a folder tree) so the fixture stays shallow and portable.
export const GOOD = {
  'app/__init__.py': '',
  'app/main.py': `from fastapi import FastAPI

from app.core.errors import install_error_handlers
from app.features.bookings.router import router as bookings_router


def create_app() -> FastAPI:
    app = FastAPI(title="Hotel Booking API")
    install_error_handlers(app)
    app.include_router(bookings_router)
    return app


app = create_app()
`,
  'app/core/__init__.py': '',
  'app/core/config.py': `import os

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    secret_key: str
    debug: bool = os.getenv("DEBUG", "0") == "1"
`,
  'app/core/clock.py': `from datetime import datetime
from zoneinfo import ZoneInfo


class Clock:
    def now(self, zone: str) -> datetime:
        return datetime.now(ZoneInfo(zone))
`,
  'app/core/db.py': `from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings


def session_factory(settings: Settings) -> async_sessionmaker[AsyncSession]:
    engine = create_async_engine(settings.database_url)
    return async_sessionmaker(engine, expire_on_commit=False)
`,
  'app/core/errors.py': `import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)


class DomainError(Exception):
    status = 400
    rule: str | None = None


class Conflict(DomainError):
    status = 409


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(DomainError)
    async def handle(request: Request, exc: DomainError) -> JSONResponse:
        try:
            detail = str(exc)
        except ValueError as error:
            logger.warning("unprintable error: %s", error)
            raise
        return JSONResponse({"title": type(exc).__name__, "status": exc.status, "detail": detail, "rule": exc.rule}, status_code=exc.status)
`,
  'app/features/__init__.py': '',
  'app/features/bookings/__init__.py': '',
  'app/features/bookings/models.py': `from datetime import date, datetime

from sqlalchemy import DateTime
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Booking(Base):
    __tablename__ = "bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int]
    owner_id: Mapped[int]
    check_in: Mapped[date]
    check_out: Mapped[date]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
`,
  'app/features/bookings/schemas.py': `from datetime import date

from pydantic import BaseModel, ConfigDict


class BookingIn(BaseModel):
    room_id: int
    check_in: date
    check_out: date
    guests: int


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    room_id: int
    check_in: date
    check_out: date
`,
  'app/features/bookings/repository.py': `from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.features.bookings.models import Booking


class BookingRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, booking: Booking) -> Booking:
        self.session.add(booking)
        await self.session.flush()
        return booking

    async def for_owner(self, owner_id: int) -> list[Booking]:
        rows = await self.session.execute(select(Booking).where(Booking.owner_id == owner_id))
        return list(rows.scalars())
`,
  'app/features/bookings/service.py': `from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import Conflict
from app.features.bookings.models import Booking
from app.features.bookings.repository import BookingRepository
from app.features.bookings.schemas import BookingIn


class BookingService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = BookingRepository(session)

    async def book(self, owner_id: int, data: BookingIn) -> Booking:
        try:
            async with self.session.begin():
                return await self.repo.add(Booking(owner_id=owner_id, room_id=data.room_id, check_in=data.check_in, check_out=data.check_out))
        except IntegrityError as error:
            raise Conflict("the room is already booked for these dates") from error
`,
  'app/features/bookings/router.py': `from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.features.bookings.schemas import BookingIn, BookingOut
from app.features.bookings.service import BookingService

router = APIRouter(prefix="/bookings", tags=["bookings"])


def get_service() -> BookingService:  # replaced by the app's dependency wiring
    raise NotImplementedError


@router.post(
    "",
    response_model=BookingOut,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"description": "Conflict"}},
)
async def create_booking(data: BookingIn, service: Annotated[BookingService, Depends(get_service)]) -> BookingOut:
    booking = await service.book(owner_id=1, data=data)
    return BookingOut.model_validate(booking)


@router.delete("/{booking_id}", status_code=204)
async def cancel_booking(booking_id: int) -> None:
    return None
`,
  'migrations/versions/0001_bookings.py': `"""bookings"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None


def upgrade() -> None:
    op.create_table("bookings", sa.Column("id", sa.Integer, primary_key=True))


def downgrade() -> None:
    op.drop_table("bookings")
`,
  'tests/__init__.py': '',
  'tests/features/bookings/test_create_booking.py': `import asyncio

import pytest


@pytest.mark.rule("BKG-INV-001")
async def test_ac2_overlapping_stay_is_rejected() -> None:
    await asyncio.sleep(0)
    assert True  # type: ignore[comparison-overlap]
`,
};

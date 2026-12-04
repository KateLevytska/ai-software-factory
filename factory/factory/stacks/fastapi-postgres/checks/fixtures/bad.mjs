// A backend with one or more violations of every auto rule checked by run.mjs,
// modelled on the defects of the reference API. EXPECTED lists, per rule, a file
// that must be reported; run.test.mjs asserts all of them.
export const BAD = {
  'app/main.py': 'from fastapi import FastAPI\n\napp = FastAPI()\nprint("started")\n',
  'app/core/__init__.py': '',
  'app/core/db.py': `import os

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.features.bookings.service import BookingService

engine = create_engine("postgresql://admin:s3cret@localhost/hotel")
DATABASE_URL = os.environ["DATABASE_URL"]
`,
  'app/core/settings_helpers.py': 'SECRET_KEY = "dev-secret-123456"\n',
  'app/features/bookings/__init__.py': '',
  'app/features/bookings/utils.py': 'from datetime import datetime, date\n\n\ndef today():\n    return date.today()\n\n\ndef stamp():\n    return datetime.utcnow()\n',
  'app/features/bookings/models.py': `from sqlalchemy import Column, DateTime, Integer
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


class Booking(Base):
    __tablename__ = "bookings"
    id = Column(Integer, primary_key=True)
    created_at = Column(DateTime())
`,
  'app/features/bookings/repository.py': `from fastapi import HTTPException


class BookingRepository:
    def __init__(self, session):
        self.session = session

    async def add(self, booking):
        self.session.add(booking)
        await self.session.commit()

    async def by_slot(self, slot):
        return await self.session.execute(f"SELECT * FROM bookings WHERE slot = '{slot}'")

    async def get(self, booking_id):
        raise HTTPException(status_code=404)
`,
  'app/features/bookings/service.py': `from datetime import datetime

from app.features.rooms.repository import RoomRepository


class BookingService:
    def __init__(self, repo):
        self.repo = repo

    async def book(self, data):
        try:
            check_lead_time(datetime.now(), data)
        except Exception:
            pass
        try:
            return await self.repo.add(data)
        except:
            raise
`,
  'app/features/bookings/router.py': `from fastapi import APIRouter
from sqlalchemy.ext.asyncio import AsyncSession

from . import repository
from .models import Booking

router = APIRouter()


@router.post("/bookings")
async def create_booking(data) -> dict:
    return {"ok": True}  # noqa


@router.get("/bookings/{booking_id}", response_model=None)
async def get_booking(booking_id: int):
    x = 1  # type: ignore
    return x
`,
  'app/features/rooms/__init__.py': '',
  'app/features/rooms/repository.py': 'class RoomRepository:\n    pass\n',
  'migrations/versions/0001_bookings.py': '"""bookings"""\n\n\ndef upgrade() -> None:\n    pass\n\n\ndef downgrade() -> None:\n    pass\n',
  'tests/features/rooms/test_rooms.py': 'import time\n\n\ndef test_rooms():\n    time.sleep(1)\n',
};

/** rule → a file (backend-relative) where it must fire. */
export const EXPECTED = {
  'BE-STRUCT-01': 'app/features/bookings/utils.py',
  'BE-STRUCT-02': 'app/core/db.py',
  'BE-STRUCT-03': 'app/features/bookings/service.py',
  'BE-API-01': 'app/features/bookings/router.py',
  'BE-API-02': 'app/features/bookings/router.py',
  'BE-API-03': 'app/features/bookings/router.py',
  'BE-DATA-01': 'app/features/bookings/models.py',
  'BE-DATA-02': 'app/features/bookings/repository.py',
  'BE-DATA-03': 'app/features/bookings/repository.py',
  'BE-DATA-05': 'app/features/bookings/utils.py',
  'BE-DATA-07': 'app/core/db.py',
  'BE-MIG-02': 'migrations/versions/0001_bookings.py',
  'BE-ERR-01': 'app/features/bookings/repository.py',
  'BE-ERR-03': 'app/features/bookings/service.py',
  'BE-SEC-01': 'app/core/db.py',
  'BE-SEC-03': 'app/core/db.py',
  'BE-TEST-01': 'app/features/bookings/service.py',
  'BE-TEST-06': 'tests/features/rooms/test_rooms.py',
  'BE-CODE-04': 'app/main.py',
  'BE-CODE-05': 'app/features/bookings/router.py',
};

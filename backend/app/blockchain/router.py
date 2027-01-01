"""Local simulated payment ledger endpoints (Phase 13 / Feature 6)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from . import service
from .schemas import LedgerEventIn

router = APIRouter(prefix="/v1/payments/ledger", tags=["payment-ledger-demo"])


@router.get("")
def get_ledger(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.list_events(db, user)


@router.get("/verify")
def verify_ledger(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.verify_chain(db)


@router.post("/events")
def append_ledger_event(body: LedgerEventIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.append_event(db, user, body)

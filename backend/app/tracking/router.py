"""Simulated application & payment tracker endpoints (Phase 12 / Feature 5)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from . import service
from .schemas import ApplicationCreateIn, ApplicationPatchIn, PaymentCreateIn

router = APIRouter(prefix="/v1/tracking", tags=["tracking"])


@router.get("/applications")
def list_applications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.list_applications(db, user)


@router.post("/applications")
def create_application(body: ApplicationCreateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.create_application(db, user, body)


@router.get("/applications/{application_id}")
def get_application(application_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.serialize_application(db, service.get_owned(db, user, application_id))


@router.patch("/applications/{application_id}")
def update_application(
    application_id: str, body: ApplicationPatchIn,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    return service.update_application(db, user, application_id, body)


@router.delete("/applications/{application_id}")
def delete_application(application_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.delete_application(db, user, application_id)


@router.get("/payments")
def list_payments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.list_payments(db, user)


@router.post("/payments")
def create_payment(body: PaymentCreateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.create_payment(db, user, body)


@router.delete("/payments/{payment_id}")
def delete_payment(payment_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.delete_payment(db, user, payment_id)

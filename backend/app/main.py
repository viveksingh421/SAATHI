import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .ai import router as assistant_router
from .autofill import router as autofill_router
from .blockchain import router as ledger_router
from .changes import jobs as change_jobs
from .changes import router as changes_router
from .config import get_settings
from .db import init_db
from .errors import ApiException, api_exception_handler
from .grievance import router as grievance_router
from .rejection import router as rejection_router
from .reminders import jobs as reminder_jobs
from .reminders import router as reminders_router
from .routers import auth, documents, portfolio, schemes
from .tracking import router as tracking_router

logging.basicConfig(level=logging.INFO)
settings = get_settings()

@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    change_jobs.start_monitor()
    reminder_jobs.start_monitor()
    try:
        yield
    finally:
        await change_jobs.stop_monitor()
        await reminder_jobs.stop_monitor()


app = FastAPI(
    title="Scheme Saathi API",
    version="0.13.0",
    docs_url=None if settings.is_production else "/docs",
    lifespan=lifespan,
)
app.add_exception_handler(ApiException, api_exception_handler)  # type: ignore[arg-type]

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


FIELD_LABELS = {
    "full_name": "Full name",
    "email": "Email address",
    "mobile": "Mobile number",
    "password": "Password",
    "new_password": "New password",
    "state": "State",
    "district": "District",
    "identifier": "Email or mobile number",
    "code": "Reset code",
    "refresh_token": "Session token",
    "accept_terms": "Terms of Use",
    "accept_privacy": "Privacy Policy",
    "category": "Document category",
    "title": "Document title",
    "scheme_id": "Scheme",
    "file": "File",
    "consent_storage": "Storage consent",
    "user_declared_expiry": "Expiry date",
    "consent_autofill": "Autofill consent",
    "acknowledged": "Review confirmation",
    "overrides": "Edited fields",
    "text": "Rejection reason",
    "submitted_on": "Submission date",
    "stage": "Current stage",
    "application_reference": "Application reference",
    "paid_on": "Payment date",
    "event_date": "Event date",
    "amount_inr": "Amount (INR)",
    "acknowledged_simulated": "Simulated entry confirmation",
}


def _friendly_message(error: dict) -> str:
    field = str(error.get("loc", ["", ""])[-1]) if error.get("loc") else ""
    label = FIELD_LABELS.get(field, "This field")
    ctx = error.get("ctx", {}) or {}
    kind = error.get("type", "")
    if kind == "string_too_short":
        return f"{label} must be at least {ctx.get('min_length')} characters."
    if kind == "string_too_long":
        return f"{label} must be at most {ctx.get('max_length')} characters."
    if kind == "missing":
        return f"{label} is required."
    return str(error.get("msg", "Invalid value.")).removeprefix("Value error, ")


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    errors = exc.errors()
    message = _friendly_message(errors[0]) if errors else "Invalid request."
    fields = {str(e.get("loc", ["", ""])[-1]): _friendly_message(e) for e in errors if e.get("loc")}
    return JSONResponse(
        status_code=422,
        content={"error": {"code": "VALIDATION_ERROR", "message": message, "details": fields}},
    )


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(documents.router)
app.include_router(portfolio.router)
app.include_router(schemes.router)
app.include_router(assistant_router.router)
app.include_router(changes_router.router)
app.include_router(autofill_router.router)
app.include_router(rejection_router.router)
app.include_router(grievance_router.router)
app.include_router(reminders_router.router)
app.include_router(tracking_router.router)
app.include_router(ledger_router.router)

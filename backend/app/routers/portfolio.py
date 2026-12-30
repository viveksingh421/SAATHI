from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..portfolio import service
from ..portfolio.constants import PURPOSE_STORAGE
from ..portfolio.schemas import (
    AdditionalIn,
    ConsentIn,
    EducationIn,
    EngineProfileOut,
    FamilyIn,
    FinancialIn,
    PersonalIn,
    PortfolioOut,
)

router = APIRouter(prefix="/v1/portfolio", tags=["portfolio"])


def _changed(model) -> dict:
    """Only the fields the client actually sent (null values are kept so they can clear a field)."""
    return {k: getattr(model, k) for k in model.model_fields_set}


@router.get("", response_model=PortfolioOut)
def get_portfolio(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> PortfolioOut:
    return service.build_view(db, user)


@router.patch("/personal", response_model=PortfolioOut)
def update_personal(body: PersonalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.apply_personal(db, user, _changed(body))


@router.patch("/education", response_model=PortfolioOut)
def update_education(body: EducationIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.apply_section(db, user, _changed(body))


@router.patch("/financial", response_model=PortfolioOut)
def update_financial(body: FinancialIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.apply_section(db, user, _changed(body))


@router.patch("/family", response_model=PortfolioOut)
def update_family(body: FamilyIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = _changed(body)
    if "members" in data and data["members"] is not None:
        data["members"] = [m.model_dump() for m in data["members"]]
    return service.apply_family(db, user, data)


@router.patch("/additional", response_model=PortfolioOut)
def update_additional(body: AdditionalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.apply_section(db, user, _changed(body))


@router.post("/consents", response_model=PortfolioOut)
def set_consent(body: ConsentIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.set_consent(db, user, body.purpose, body.granted)


@router.delete("", response_model=PortfolioOut, status_code=status.HTTP_200_OK)
def delete_portfolio(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Deletes all portfolio information and withdraws consent. The sign-in account is kept."""
    return service.delete_all(db, user)


@router.get("/engine-profile", response_model=EngineProfileOut)
def engine_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> EngineProfileOut:
    """Structured profile consumed by the scheme matching engine. Only the signed-in user can read their own."""
    return service.build_engine_profile(db, user)

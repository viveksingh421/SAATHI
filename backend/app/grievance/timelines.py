"""Curated, clearly-labelled SAMPLE indicative timelines and official grievance channels.

These durations are SIMULATED demonstration values — NOT official service-level agreements.
Processing times in real schemes vary by state, cycle and verification load. Citizens can enter
a period printed on their own official acknowledgement, in which case the assessment uses that
value instead and labels its basis `user_supplied_official`.
"""

from __future__ import annotations

from ..schemes import catalogue

SIMULATED_NOTICE = (
    "SIMULATED DEMO: expected timelines shown here are sample indicators, not official service "
    "levels. Enter the processing time from your official acknowledgement slip or portal to check "
    "against a source you have, and confirm current timelines with the scheme authority."
)

DISCLAIMER = (
    "A 'may be delayed' result only compares the dates you entered with an indicative or "
    "user-supplied timeline. It is not an official delay finding; only the scheme authority can "
    "confirm status, reasons or redress."
)

# scheme_id -> (sample_indicative_days, sample_stage_note)
SAMPLE_TIMELINES: dict[str, tuple[int, str]] = {
    "nsp-post-matric": (45, "Institution + state NSP verification"),
    "pm-yasasvi-post-matric": (45, "Institution + state NSP verification"),
    "nsp-pwd-post-matric": (45, "Institution + state NSP verification"),
    "nmmss": (60, "State selection test + NSP verification"),
    "pm-vidyalaxmi": (30, "Bank/QHEI loan processing"),
    "pm-kisan": (30, "State land-record and e-KYC verification"),
    "pmfby": (45, "State agriculture department verification"),
    "aicte-pragati": (45, "Institution + AICTE/NSP verification"),
    "pmmvy": (30, "State register and ASHA verification"),
    "mgnrega": (15, "Job-card / work-demand acknowledgement"),
    "pmkvy": (21, "Training centre and state verification"),
    "pmjay": (15, "State/PMJAY eligibility verification"),
    "ab-pmjay-vay-vandana": (15, "State health verification"),
    "pmay-g": (60, "Survey / beneficiary-list verification"),
    "pm-mudra": (30, "Bank loan processing"),
    "atal-pension-yojana": (30, "State pension verification"),
    "pm-divyangjan-pension": (45, "State disability verification"),
    "ignoaps": (60, "State pension verification"),
    "sukanya-samriddhi": (30, "Bank/post-office account linked verification"),
    "tn-kalaignar-magalir-urimai-thogai": (45, "State notification cycle"),
    "mh-rajarshi-shahu-ebc": (45, "MahaDBT verification"),
}

TERMINAL_STAGES = frozenset({"approved", "payment_completed", "rejected"})


def sample_timeline(scheme_id: str) -> dict | None:
    scheme = catalogue.get_scheme(scheme_id)
    if scheme is None:
        return None
    entry = SAMPLE_TIMELINES.get(scheme_id)
    if entry is None:
        return None
    days, note = entry
    return {
        "schemeId": scheme_id,
        "schemeTitle": scheme["shortTitle"] or scheme["title"],
        "sampleExpectedDays": days,
        "sampleNote": note,
        "officialSourceLabel": scheme["officialSourceLabel"],
        "officialUrl": scheme["officialUrl"],
        "simulated": True,
        "notice": SIMULATED_NOTICE,
    }


def all_timelines() -> list[dict]:
    return [t for sid in SAMPLE_TIMELINES if (t := sample_timeline(sid)) is not None]


def official_channels(scheme_id: str | None) -> list[dict]:
    """Only official sources present in the curated directory — never invented contacts."""
    scheme = catalogue.get_scheme(scheme_id) if scheme_id else None
    if scheme is None:
        return [{
            "label": "Official portal where you applied",
            "detail": "Use the status/helpline/grievance option shown on your acknowledgement or portal.",
            "url": None,
            "sourceLabel": "Your application acknowledgement",
        }]
    channels = [
        {
            "label": f"{scheme['officialSourceLabel']} — official portal & helpdesk",
            "detail": "Check the application status and the grievance/helpdesk section on the official portal.",
            "url": scheme["officialUrl"],
            "sourceLabel": scheme["officialSourceLabel"],
        },
        {
            "label": "Institution / state nodal officer",
            "detail": "For student and state schemes, ask your college or state nodal office about verification delays.",
            "url": scheme["officialUrl"],
            "sourceLabel": scheme["officialSourceLabel"],
        },
        {
            "label": "Official grievance / appeal route",
            "detail": "If the portal offers a formal grievance or appeal form, use it with your application reference. Never share OTPs or banking PINs.",
            "url": scheme["officialUrl"],
            "sourceLabel": scheme["officialSourceLabel"],
        },
    ]
    return channels

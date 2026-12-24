"""
Renders a completed session's report as Markdown or PDF for download.
"""
from fpdf import FPDF

from app.db.models import Session


def _section(title: str, body: str) -> str:
    return f"## {title}\n\n{body}\n"


def _points(report: dict) -> list[tuple[str, list[str]]]:
    sections = [("For", report.get("points_for")), ("Against", report.get("points_against"))]
    return [(title, points) for title, points in sections if points]


def report_to_markdown(session: Session) -> str:
    report = session.report or {}
    lines = [
        f"# Research Report: {session.company_name}",
        "",
        f"**Website:** {session.website}  ",
        f"**Objective:** {session.objective}",
        "",
        # Reports saved before verdicts existed don't have one
        *([_section("Verdict", report["verdict"])] if report.get("verdict") else []),
        *(_section(title, "\n".join(f"- {p}" for p in points)) for title, points in _points(report)),
        _section("Company Overview", report.get("company_overview", "")),
        _section("Products & Services", report.get("products_and_services", "")),
        _section("Target Customers", report.get("target_customers", "")),
        _section("Business Signals", report.get("business_signals", "")),
        _section("Risks & Challenges", report.get("risks_and_challenges", "")),
    ]

    questions = report.get("suggested_discovery_questions", [])
    lines.append("## Suggested Discovery Questions\n")
    lines.extend(f"{i + 1}. {q}" for i, q in enumerate(questions))
    lines.append("")

    lines.append(_section("Suggested Outreach Strategy", report.get("suggested_outreach_strategy", "")))

    unknowns = report.get("unknowns", [])
    if unknowns:
        lines.append("## Unknowns\n")
        lines.extend(f"- {u}" for u in unknowns)
        lines.append("")

    sources = report.get("sources", [])
    if sources:
        lines.append("## Sources\n")
        lines.extend(f"{i + 1}. [{s.get('title') or s.get('url')}]({s.get('url')})" for i, s in enumerate(sources))
        lines.append("")

    return "\n".join(lines)


def _multi_cell(pdf: FPDF, height: float, text: str) -> None:
    # multi_cell with width=0 can leave the cursor at the right margin instead of
    # resetting to the left margin, causing "not enough horizontal space" on the
    # next call. Explicitly reset x beforehand.
    pdf.set_x(pdf.l_margin)
    # shortcut: core fonts only cover cp1252, other scripts print as "?"; bundle a TTF to support them.
    pdf.multi_cell(0, height, text.encode("cp1252", "replace").decode("cp1252"))


def report_to_pdf_bytes(session: Session) -> bytes:
    pdf = FPDF()
    pdf.core_fonts_encoding = "cp1252"  # latin-1 lacks dashes and curly quotes
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 16)
    _multi_cell(pdf, 10, session.company_name)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(90, 90, 90)
    _multi_cell(pdf, 6, f"Website: {session.website}")
    _multi_cell(pdf, 6, f"Objective: {session.objective}")
    pdf.set_text_color(0, 0, 0)
    pdf.ln(4)

    report = session.report or {}

    def section(title: str, body: str) -> None:
        pdf.set_font("Helvetica", "B", 12)
        _multi_cell(pdf, 8, title)
        pdf.set_font("Helvetica", "", 10)
        _multi_cell(pdf, 6, body or "-")
        pdf.ln(2)

    if report.get("verdict"):
        section("Verdict", report["verdict"])
    for title, points in _points(report):
        section(title, "\n".join(f"- {p}" for p in points))
    section("Company Overview", report.get("company_overview", ""))
    section("Products & Services", report.get("products_and_services", ""))
    section("Target Customers", report.get("target_customers", ""))
    section("Business Signals", report.get("business_signals", ""))
    section("Risks & Challenges", report.get("risks_and_challenges", ""))

    questions = report.get("suggested_discovery_questions", [])
    section(
        "Suggested Discovery Questions",
        "\n".join(f"{i + 1}. {q}" for i, q in enumerate(questions)) or "-",
    )

    section("Suggested Outreach Strategy", report.get("suggested_outreach_strategy", ""))

    unknowns = report.get("unknowns", [])
    if unknowns:
        section("Unknowns", "\n".join(f"- {u}" for u in unknowns))

    sources = report.get("sources", [])
    if sources:
        section(
            "Sources",
            "\n".join(f"{i + 1}. {s.get('title') or s.get('url')} ({s.get('url')})" for i, s in enumerate(sources)),
        )

    return bytes(pdf.output())

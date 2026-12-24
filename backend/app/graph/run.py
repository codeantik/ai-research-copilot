"""
CLI entrypoint for Phase 1 standalone testing.

Usage:
    python -m app.graph.run "Stripe" "https://stripe.com" "evaluate as a potential payments partner"
"""
import sys
import json
import uuid

from app.logging import configure_logging, get_logger

configure_logging()
logger = get_logger(__name__)


def main() -> None:
    if len(sys.argv) < 4:
        print("Usage: python -m app.graph.run <company> <website> <objective>")
        sys.exit(1)

    company_name = sys.argv[1]
    website = sys.argv[2]
    objective = " ".join(sys.argv[3:])
    session_id = str(uuid.uuid4())

    print(f"\n{'='*60}")
    print("  Signal CLI")
    print(f"{'='*60}")
    print(f"  Company  : {company_name}")
    print(f"  Website  : {website}")
    print(f"  Objective: {objective}")
    print(f"  Session  : {session_id}")
    print(f"{'='*60}\n")

    from langgraph.checkpoint.memory import MemorySaver

    from app.graph.builder import build_graph

    graph = build_graph(checkpointer=MemorySaver())

    initial_state = {
        "session_id": session_id,
        "company_name": company_name,
        "website": website,
        "objective": objective,
        "revision_count": 0,
        "errors": [],
    }

    config = {"configurable": {"thread_id": session_id}}

    print("[*] Running graph...\n")
    for event in graph.stream(initial_state, config=config):
        for node_name, output in event.items():
            status = output.get("status", node_name)
            print(f"  -> Node completed: {node_name}  (status={status})")
            if node_name == "quality_check":
                passed = output.get("quality_passed", "?")
                rev = output.get("revision_count", "?")
                print(f"     quality_passed={passed}, revision_count={rev}")

    # Retrieve final state
    final = graph.get_state(config)
    state_values = final.values

    report = state_values.get("report", {})
    errors = state_values.get("errors", [])

    print(f"\n{'='*60}")
    print("  REPORT SUMMARY")
    print(f"{'='*60}")
    if report:
        print(f"\nVerdict:\n{report.get('verdict', 'N/A')}")
        print(f"\nCompany Overview:\n{report.get('company_overview', 'N/A')[:400]}\n")
        print(f"Products & Services:\n{report.get('products_and_services', 'N/A')[:400]}\n")
        print(f"Suggested Discovery Questions:")
        for q in report.get("suggested_discovery_questions", []):
            print(f"  - {q}")
        print(f"\nUnknowns:")
        for u in report.get("unknowns", []):
            print(f"  - {u}")
        print(f"\nSources ({len(report.get('sources', []))}):")
        for s in report.get("sources", []):
            print(f"  - {s.get('title')} — {s.get('url')}")
    else:
        print("No report generated.")

    if errors:
        print(f"\nErrors/Warnings ({len(errors)}):")
        for e in errors:
            print(f"  ! {e}")

    print(f"\n{'='*60}\n")

    # Dump full report to JSON file
    output_file = f"report_{session_id[:8]}.json"
    with open(output_file, "w") as f:
        json.dump(state_values, f, indent=2, default=str)
    print(f"Full state saved to: {output_file}\n")


if __name__ == "__main__":
    main()

// ============================================================
// slidesContent.js — Single Source of Truth for Editable Text
// ============================================================
// Every editable text block has a unique, human-readable key.
// The save engine writes to THIS file (never App.jsx).
// Keys follow the pattern: s{slideId}_{section}_{field}
// ============================================================

const slidesContent = {

    // ── Slide 0: Title Slide ──────────────────────────────────
    "s0_badge": "Master Thesis Defense",
    "s0_title": "AI for Project Test Management",
    "s0_subtitle": "Making AI Operational in Allianz Technology\u2019s Project Management Workflows",
    "s0_author": "Hardik Mehta",
    "s0_affiliation": "Allianz Technology SE | 26 February 2026",
    "s0_advisor1": "Academic Supervisor: Prof. Michael Bals",
    "s0_advisor2": "Company Supervisor: Mr. Doran Holger Scholl",

    // ── Slide 1: The Contextual Implementation Gap ────────────
    "s1_left_title": "The AI Illusion",
    "s1_left_desc": "Complex models, endless generic tools, and disconnected academic feasibility.",
    "s1_right_title": "Enterprise Reality",
    "s1_right_desc": "Overwhelmed PMs, data silos, strict privacy rules, and trust barriers.",

    // ── Slide 30: The AI Adoption Gap ─────────────────────────
    "s30_badge": "Gartner Insight",
    "s30_title": "The AI Adoption Gap",
    "s30_subtitle": "AI innovation is racing ahead, but practical adoption lags far behind.",
    "s30_context_label": "Strategic Context (Allianz 2027)",
    "s30_context_text": "\"Allianz's 2027 strategy calls for AI-enabled operations \u2014 but on the ground, project managers work across disconnected tools, isolated data, and high coordination overhead, making AI adaptation complex.\"",
    "s30_problem_label": "The Shortlist Problem",
    "s30_problem_text": "Decision makers can find many candidate AI-in-PM applications in the literature, but no structured, evidence-based method exists to translate that evidence into a shortlist that fits a specific enterprise context.",

    // ── Slide 40: Thesis Objectives ───────────────────────────
    "s40_obj1": "Identify AI-in-project-management use cases from literature",
    "s40_obj2": "Identify which PM lifecycle phases are impacted and how (benefit themes)",
    "s40_obj3": "Identify prerequisites: technology categories, data and tool requirements",
    "s40_obj4": "Identify implementation challenges and mitigation strategies",
    "s40_obj5": "Evaluate Allianz Technology practitioner priorities and perceived value",
    "s40_obj6": "Deliver contextual roadmap for Top-5 use cases considering prerequisites and complexity",

    // ── Slide 2: Methodology ──────────────────────────────────
    "s2_layer_slr_title": "SLR",
    "s2_layer_slr_desc": "Performed a rigorous Systematic Literature Review. Extracting proven AI use cases and their project management impacts, implementation challenges and other crucial attributes.",
    "s2_layer_synth_title": "Synthesis",
    "s2_layer_synth_desc": "Applied systematic, code-based standardization to the raw dataset to remove overlaps, resulting in an exclusive, collectively exhaustive list of AI applications.",
    "s2_layer_context_title": "Context Validation",
    "s2_layer_context_desc": "Conducted a practitioner survey across Project managers in Allianz Technology to determine perceived value and identify the immediate implementation priorities.",
    "s2_layer_roadmap_title": "Roadmap",
    "s2_layer_roadmap_desc": "Create a contextual roadmap by considering implementation complexity and requirements.",

    // ── Slide 37: Technology & Requirements Landscape ─────────
    "s37_subtitle": "Mapping core AI technologies, required data inputs, and tool dependencies",

    // ── Slide 3: SLR Insights vs. Allianz Reality (Pre-annotated) ──
    // UC14
    "s3_uc14_header": "Morning Stand-up Support | 65.5% Top-5 Selection",
    "s3_uc14_title": "UC14: Drafting Meeting Minutes & Summaries",
    "s3_uc14_tool1": "Teams / Webex",
    "s3_uc14_tool2": "Copilot / Azure OpenAI",
    "s3_uc14_tool3": "Confluence",
    "s3_uc14_data": "Audio Transcripts",
    "s3_uc14_tools": "Copilot / Azure OpenAI API",
    "s3_uc14_metrics": "Meeting Efficiency Gain; Team Engagement Improvement",
    "s3_uc14_challenge": "Privacy & Loss of Context",
    "s3_uc14_mitigation": "Secure Tenant + Human-in-loop review",
    // UC02
    "s3_uc02_header": "Mid-Morning Knowledge Support | 51.7% Top-5 Selection",
    "s3_uc02_title": "UC02: AI PM Assistant & Knowledge Retrieval",
    "s3_uc02_tool1": "SharePoint / Wiki",
    "s3_uc02_tool2": "Azure OpenAI + Vector DB",
    "s3_uc02_tool3": "Chat Interface",
    "s3_uc02_data": "Project Docs / Lessons Learned",
    "s3_uc02_tools": "Vector DB / RAG Architecture / MCP",
    "s3_uc02_challenge": "AI Hallucinations & Data Privacy",
    "s3_uc02_mitigation": "Forced Citations + Role-Based Access",
    // UC07
    "s3_uc07_header": "Midday Coordination Support | 48.3% Top-5 Selection",
    "s3_uc07_title": "UC07: Automating Routine Workflows",
    "s3_uc07_tool1": "Jira",
    "s3_uc07_tool2": "Power Automate + AI",
    "s3_uc07_tool3": "Teams / Jira Subtasks",
    "s3_uc07_data": "Jira Status Triggers & Logs",
    "s3_uc07_tools": "Power Automate + Azure OpenAI",
    "s3_uc07_metrics": "Task Automation Rate; Administrative Time Saved",
    "s3_uc07_challenge": "Integration Complexity & Rigid Rules",
    "s3_uc07_mitigation": "API Wrappers + Automated Approval Gates",
    // UC12
    "s3_uc12_header": "End-of-Day Reporting Support | 48.3% Top-5 Selection (Highest Mean Value)",
    "s3_uc12_title": "UC12: Automated Status Reports",
    "s3_uc12_tool1": "Live Jira Data",
    "s3_uc12_tool2": "GenAI Lab Agent / MCP",
    "s3_uc12_tool3": "Draft Document",
    "s3_uc12_data": "Sprint Metrics, Issue Logs",
    "s3_uc12_tools": "GenAI Lab Agent / Model Context Protocol",
    "s3_uc12_metrics": "Reporting Time Reduction; Decision-Making Speed",
    "s3_uc12_challenge": "Stakeholder Trust in Automated Metrics",
    "s3_uc12_mitigation": "Drill-down Source Links + Mandatory PM Review",
    // UC04
    "s3_uc04_header": "Proactive Risk Monitoring Support | 41.4% Top-5 Selection",
    "s3_uc04_title": "UC04: Forecasting Timeline Delays",
    "s3_uc04_tool1": "Jira Actuals",
    "s3_uc04_tool2": "Azure ML Studio",
    "s3_uc04_tool3": "Power BI Radar",
    "s3_uc04_data": "Jira Planned vs Actuals, Velocity",
    "s3_uc04_tools": "Azure ML / Scikit-learn / Power BI",
    "s3_uc04_metrics": "Forecast Accuracy Improvement; Early Warning Effectiveness",
    "s3_uc04_challenge": "Data Incompleteness & Black Box Trust",
    "s3_uc04_mitigation": "Strict Jira Hygiene + XAI (SHAP values)",
    // SLR box
    "s3_slr_heading": "Focus: Planning & Monitoring",
    "s3_slr_subheading": "Complex Effort Estimation & Algorithmic Cost Forecasting",
    "s3_slr_desc": "The literature is heavily concentrated on complex predictive machine learning models that require large historical datasets.",
    // Allianz box
    "s3_allianz_heading": "Focus: Execution & Daily Assistance",
    "s3_allianz_subheading": "Immediate Administrative Relief",
    "s3_allianz_desc": "Our PMs actively preferred generative tools that reduce their daily coordination and reporting overhead.",

    // ── Slide 4: A Day in the Life ────────────────────────────
    // (Same UC cards but in non-editable layout — Slide 4 uses Lucide icons)
    // These are static duplicates rendered with JSX components, not contenteditable

    // ── Slide 9: Implementation Roadmap ───────────────────────
    "s9_wave1_title": "Low Historical Data Dependency",
    "s9_wave1_subtitle": "Builds trust and establishes organizational data habits.",
    "s9_wave1_desc": "These have very low historical data dependencies and can use existing tools to deliver immediate and visible value, establish data quality practices, and build stakeholder trust.",
    "s9_wave2_title": "High Historical Data Dependency",
    "s9_wave2_subtitle": "Requires Wave 1 data governance to succeed. Do not rush.",
    "s9_wave2_desc": "These predictive tools require clean historical data aggregation and complex RAG infrastructure. They absolutely depend on the data governance established in Wave 1.",

    // ── Slide 10: Key Enablers ────────────────────────────────
    "s10_enabler1_title": "1. Data Governance is a Prerequisite",
    "s10_enabler1_desc": "Wave 2 predictive models will fail if Jira data is messy. Enforce strict data quality in Wave 1 so models learn from clean history.",
    "s10_enabler2_title": "2. API/MCP Integration",
    "s10_enabler2_desc": "Avoid new standalone silos. Success depends on a unified integration layer using MCP/APIs to connect external tools to AI systems.",
    "s10_enabler3_title": "3. Human-in-the-Loop is Mandatory",
    "s10_enabler3_desc": "Refuse black-box recommendations. AI augments PMs, not replaces judgment, and every automated output needs human review before go-live.",

    // ── Slide 11: Research Boundaries ─────────────────────────
    "s11_heading": "Limitations & Reality Check",
    "s11_limit1": "Single Researcher Methodology:",
    "s11_limit1_desc": "Systematic data extraction and coding by one researcher carries slight subjectivity risk in an academic context.",
    "s11_limit2": "A Snapshot in Time:",
    "s11_limit2_desc": "Initial analysis used 29 practitioners; at 45 responses, Top 5 findings remained unchanged.",
    "s11_limit3": "Exposure to Emerging Technologies:",
    "s11_limit3_desc": "Strict SLR protocols limited inclusion of newer studies without real-world evidence, reducing exposure to areas like Agentic AI.",
};

export default slidesContent;

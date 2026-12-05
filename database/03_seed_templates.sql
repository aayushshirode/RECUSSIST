-- ==============================================================================
-- RECUSSIST - Seed 4 Distinct Professional Resume Templates
-- ==============================================================================

MERGE INTO RESUME_TEMPLATES t
USING (
    SELECT 'modern-professional' AS TEMPLATE_KEY,
           'Modern Professional' AS NAME,
           'Two-column executive layout with navy accent header, sidebar skills & education, and high-impact experience main column.' AS DESCRIPTION,
           'Corporate & Business' AS CATEGORY_TAG,
           '{"layout":"two-column","accent":"#1E3A8A","pageSize":"A4","fontFamily":"Helvetica","sidebarWidth":"32%"}' AS LAYOUT_CONFIG_JSON
    FROM DUAL
    UNION ALL
    SELECT 'minimal-ats',
           'Minimal ATS-Friendly',
           'Single-column, ultra-clean chronological layout optimized for maximum applicant tracking system parse accuracy.',
           'High ATS Compatibility',
           '{"layout":"single-column","accent":"#0F172A","pageSize":"A4","fontFamily":"Helvetica","rules":"thin"}'
    FROM DUAL
    UNION ALL
    SELECT 'technical-engineer',
           'Technical / Software Engineer',
           'Developer-focused grid featuring categorized tech stacks, project architecture highlights, and engineering links.',
           'Engineering & Tech',
           '{"layout":"technical-grid","accent":"#2563EB","pageSize":"A4","fontFamily":"Helvetica","codeAccent":"Courier"}'
    FROM DUAL
    UNION ALL
    SELECT 'academic-fresher',
           'Academic / Fresher',
           'Centered scholarly layout prioritizing academic credentials, CGPA, coursework, internships, and capstone projects.',
           'Students & Graduates',
           '{"layout":"academic-centered","accent":"#1E3A8A","pageSize":"A4","fontFamily":"Times-Roman","educationFirst":true}'
    FROM DUAL
) src
ON (t.TEMPLATE_KEY = src.TEMPLATE_KEY)
WHEN MATCHED THEN
    UPDATE SET
        t.NAME = src.NAME,
        t.DESCRIPTION = src.DESCRIPTION,
        t.CATEGORY_TAG = src.CATEGORY_TAG,
        t.LAYOUT_CONFIG_JSON = src.LAYOUT_CONFIG_JSON,
        t.IS_ACTIVE = 1
WHEN NOT MATCHED THEN
    INSERT (TEMPLATE_KEY, NAME, DESCRIPTION, CATEGORY_TAG, LAYOUT_CONFIG_JSON, IS_ACTIVE)
    VALUES (src.TEMPLATE_KEY, src.NAME, src.DESCRIPTION, src.CATEGORY_TAG, src.LAYOUT_CONFIG_JSON, 1);

COMMIT;

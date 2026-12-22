
---
name: recordx-ui-ux
description: Use when designing, improving, reviewing, or implementing RecordX frontend interfaces, layouts, dashboards, authentication pages, student workflows, admin panels, and user experiences.
---

# RecordX Professional UI/UX Design Skill

## Project Context

RecordX is a college laboratory record generator.

Technology:
- React
- Vite
- Existing frontend architecture
- Existing Express backend API

Do not migrate to Next.js.
Do not replace the existing application architecture.
Do not change backend functionality for visual improvements.

## Design Direction

Create a professional academic SaaS application.

Visual identity:
- Primary: Deep navy blue
- Background: Soft neutral grey or off-white
- Cards: White with subtle borders
- Typography: Inter or a clean sans-serif
- Buttons: Clear, labeled, consistent
- Icons: Simple, consistent outline icons
- Corners: Subtle, consistent rounding
- Shadows: Minimal and purposeful

Avoid:
- Excessive gradients
- Excessive animations
- Too many colors
- Unnecessary glassmorphism
- Oversized headings
- Excessive empty space
- Generic AI-generated dashboard designs

## UX Principles

1. Every page must have a clear visual hierarchy.
2. Make the primary action immediately identifiable.
3. Reduce unnecessary clicks.
4. Keep forms simple and easy to understand.
5. Provide clear success, error, loading, and empty states.
6. Use consistent spacing and alignment.
7. Make navigation predictable.
8. Preserve user input when validation fails.
9. Use confirmation dialogs for destructive actions.
10. Make important information easy to scan.

## RecordX Student Experience

Improve:
- Student registration
- Google authentication
- Student login
- GitHub integration
- Subject selection
- Experiment matching
- Lab record generation
- JSON preview and editing
- PDF generation and download

Make the workflow understandable from beginning to end.

Use clear progress indicators where appropriate.

## RecordX Admin Experience

Improve:
- Admin login
- Admin dashboard
- Subject management
- Experiment management
- Add/edit forms
- Delete confirmations
- Data tables
- Search and filtering

Use professional table layouts and consistent form components.

## Component Standards

Create reusable components where appropriate:
- Buttons
- Input fields
- Form labels
- Cards
- Dialogs
- Badges
- Tables
- Navigation
- Alerts
- Loading indicators
- Empty states

Avoid duplicating styles across pages.

## Implementation Rules

1. Inspect the existing code before editing.
2. Reuse existing components and dependencies.
3. Keep API endpoints and authentication logic unchanged.
4. Preserve Google authentication and GitHub integration.
5. Preserve existing light and dark theme functionality.
6. Do not introduce unnecessary dependencies.
7. Keep the application responsive.
8. Test all modified pages after implementation.
9. Do not remove existing functionality to achieve a cleaner UI.

## Quality Checklist

Before completing a UI task, verify:

- Consistent typography
- Consistent spacing
- Responsive layouts
- Accessible contrast
- Keyboard navigation
- Clear button labels
- Proper loading states
- Proper error messages
- No horizontal overflow
- No broken existing functionality

---
name: recordx-ui-ux
description: UI/UX design and frontend enhancement guidelines for the RecordX college lab record generator.
---

# RecordX UI/UX Design Skill

## 1. Project Context

RecordX is a college laboratory record generator.

Technology:
- React
- Vite
- JavaScript
- Existing CSS and component libraries in the project

Do not migrate to Next.js or replace the existing frontend architecture.

## 2. Design Goals

Create a professional, modern, minimal and responsive academic application.

The interface should feel:
- Clean and premium
- Professional and trustworthy
- Easy for college students to understand
- Consistent across all pages
- Comfortable for extended usage

Avoid excessive gradients, unnecessary animations, oversized cards and decorative elements.

## 3. Design System

Establish consistent:
- Primary and secondary colors
- Typography hierarchy
- Spacing scale
- Border radius
- Shadows
- Button styles
- Input styles
- Card styles
- Navigation patterns

Support both light mode and dark mode.

Preserve the existing theme functionality.

## 4. Pages to Improve

### Student Authentication
- Modern login interface
- Clear registration form
- Password visibility toggle
- Proper validation messages
- Email verification status
- Responsive layout

### Student Dashboard
- Clear welcome section
- Subject selection
- Repository matching status
- Experiment completion overview
- Simple navigation

### Record Generation
- Easy-to-understand experiment list
- Clear matched and unmatched repository states
- Editable record preview
- Professional PDF generation interface
- Clear declaration and confirmation section

### Admin Dashboard
- Professional dashboard layout
- Subject management
- Experiment management
- Clear CRUD actions
- Confirmation dialogs
- Search and filtering

### Email Verification
- Clear success, failure and pending states
- Helpful error messages
- Easy navigation back to login

## 5. UX Requirements

- Every button must perform its intended action.
- Every form must have validation.
- Show loading indicators during API requests.
- Show meaningful success and error notifications.
- Prevent accidental duplicate submissions.
- Provide empty states when no data exists.
- Maintain accessibility and keyboard navigation.
- Make layouts responsive on desktop, tablet and mobile.

## 6. Code Quality Rules

- Inspect existing components before editing.
- Reuse existing components wherever possible.
- Avoid unnecessary dependencies.
- Avoid duplicated CSS.
- Keep components maintainable.
- Preserve existing API integrations.
- Preserve authentication and authorization logic.
- Preserve existing routes and application behavior.

## 7. Strict Restrictions

DO NOT:
- Modify backend functionality.
- Modify API endpoint contracts.
- Change MongoDB models.
- Change authentication logic.
- Change email verification logic.
- Remove existing features.
- Replace the existing React architecture.
- Introduce Next.js.
- Add unnecessary packages.

## 8. Implementation Workflow

1. Inspect the existing frontend structure.
2. Identify current design inconsistencies.
3. Create a consistent design system.
4. Improve the existing pages incrementally.
5. Preserve all existing functionality.
6. Test light and dark themes.
7. Test responsive layouts.
8. Run the production build.
9. Fix all UI-related errors.

Prioritize visual consistency, usability, accessibility and maintainability over decorative design.
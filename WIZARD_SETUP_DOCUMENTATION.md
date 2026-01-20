# Project Module Wizard Setup Documentation

## Table of Contents
1. [Overview](#1-overview)
2. [Getting Started](#2-getting-started)
3. [The Project Wizard Workflow](#3-the-project-wizard-workflow)
    - [Step 1: Project Identity](#step-1-project-identity)
    - [Step 2: Team Staffing](#step-2-team-staffing)
    - [Step 3: Task Distribution](#step-3-task-distribution)
4. [Technical Architecture](#4-technical-architecture)
5. [Data Model & Persistence](#5-data-model--persistence)
6. [User Roles & Visibility](#6-user-roles--visibility)
7. [Maintenance & Troubleshooting](#7-maintenance--troubleshooting)

---

## 1. Overview
The **Project Module Wizard** is a streamlined, step-by-step interface designed for Executives to initialize new projects within the TalentOps ecosystem. It bridges the gap between project planning and execution by automating team assignments and task distribution in a single unified flow.

## 2. Getting Started

### Prerequisites
- **Supabase Account**: Ensure the `projects`, `project_members`, and `tasks` tables are initialized.
- **Environment Variables**: A `.env` file with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

### Installation
```bash
npm install
npm run dev
```

## 3. The Project Wizard Workflow

### Step 1: Project Identity
- **Purpose**: Define the basic metadata of the project.
- **Fields**: 
    - `Project Name`: A unique identifier for the project.
    - `Description`: High-level goals and scope.
    - `Timeline`: Start and Estimated End dates.
- **Backend Action**: Creates a new record in the `projects` table with status `active`.

### Step 2: Team Staffing
- **Purpose**: Assign specialized roles to the project.
- **Interface**: A searchable list of all organization employees.
- **Roles**:
    - **Manager**: Oversees the entire project scope.
    - **Team Lead**: Manages specific modules or sub-teams.
    - **Consultant**: Individual contributors responsible for task execution.
- **Backend Action**: Adds records to the `project_members` table, linking `user_id` to `project_id`.

### Step 3: Task Distribution
- **Purpose**: Assign granular work items to the selected team members.
- **Functionality**:
    - Dynamically generates task input fields for each selected team member.
    - Supports multiple tasks per person.
- **Lifecycle Setup**: Automatically initializes tasks with `requirement_refiner` state and sets up `phase_validations`.
- **Backend Action**: Bulk inserts records into the `tasks` table.

## 4. Technical Architecture

### Key Components
- **`ProjectManagement.jsx`**: The main dashboard where projects are viewed and deleted. It serves as the entry point for the Wizard.
- **`ProjectWizard.jsx`**: A modal-based multi-step form that handles the complex state of project creation.
- **`ProjectContext.jsx`**: Provides global state for the "Current Project," allowing the UI to switch views based on the active selection.

### State Management
The Wizard uses a local `useState` for internal navigation (`currentStep`) and a structured `projectData` object to accumulate inputs across steps before the final commit.

## 5. Data Model & Persistence

The wizard interacts with four primary entities:

1. **Projects**: Stores name, description, and status.
2. **Project Members**: A junction table that stores the many-to-many relationship between Projects and User Profiles, including the project-specific `role`.
3. **Tasks**: Stores work items, linked to `project_id` and `assigned_to` (User ID).
4. **Profiles**: Referenced to fetch employee names and emails.

**Deletion Flow**:
When a project is deleted via `ProjectManagement.jsx`, a cascading cleanup is performed:
- `time_logs`, `task_history`, and `task_proofs` are cleaned.
- `tasks` associated with the project are removed.
- `project_members` are unlinked.
- Finally, the `projects` record is deleted.

## 6. User Roles & Visibility

- **Executive**: Has full visibility of all projects. Can access the Wizard and delete projects.
- **Manager/Team Lead**: Can see tasks for their assigned projects in the "Team Tasks" view.
- **Employee (Consultant)**: Can see tasks assigned to them across all projects in the "My Tasks" page.
- **Bifurcation**: The UI allows users to filter tasks by "Current Project" (active sidebar selection) or "All Projects" for a global view.

## 7. Maintenance & Troubleshooting

### Confirmation Dialog Issues
If the delete confirmation native dialog is blocked by the browser, the system now uses a **Custom React Confirm Modal** implemented in `ProjectManagement.jsx` to ensure reliable interaction.

### Real-time Updates
The dashboard uses Supabase real-time subscriptions to reflect project changes immediately across different user sessions.

---
*Documentation generated for TalentOps Project Wizard Setup v1.0*

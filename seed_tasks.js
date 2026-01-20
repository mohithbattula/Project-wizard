
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials. Ensure .env exists and has VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const tasksData = [
    { title: "Submit the transcript", assignee: "Kota Abhiram", lifecycle: "deployment", dueDate: "2024-01-07", hours: 1, priority: "medium" },
    { title: "Landing Page", assignee: "Meesala Siddhartha", lifecycle: "design_guidance", dueDate: "2024-01-13", hours: 8, priority: "medium" },
    { title: "Research on Projects allocation", assignee: "Vanapalli Jaswanth", lifecycle: "build_guidance", dueDate: "2024-01-08", hours: 3, priority: "medium" },
    { title: "Course player page", assignee: "Thummala Pramod Kumar", lifecycle: "build_guidance", dueDate: "2024-01-12", hours: 8, priority: "medium" },
    { title: "Simulation exercises and questionnaire", assignee: "Patan Nawaz khan", lifecycle: "completed", dueDate: "2024-01-07", hours: 10, priority: "medium" },
    { title: "Tutor dashboard", assignee: "Kanchuboyina Kusuma Latha", lifecycle: "design_guidance", dueDate: "2024-01-12", hours: 8, priority: "medium" },
    { title: "Persona Profiles feature implementation", assignee: "Vanapalli Jaswanth", lifecycle: "completed", dueDate: "2024-01-07", hours: 10, priority: "high" }
];

async function seed() {
    console.log('Starting seed...');

    // 1. Get Project ID
    // Check for 'project 1' or 'Project 1'
    const { data: projects, error: pError } = await supabase
        .from('projects')
        .select('id, name, org_id')
        .ilike('name', 'project 1');

    if (pError) {
        console.error('Error fetching project:', pError);
        return;
    }

    if (!projects || projects.length === 0) {
        console.error('Project "project 1" not found. Please create it first.');
        return;
    }

    const project = projects[0];
    console.log(`Found project: ${project.name} (${project.id})`);
    const orgId = project.org_id;

    // 2. Process Tasks
    for (const task of tasksData) {
        // Find User
        const { data: users, error: uError } = await supabase
            .from('profiles')
            .select('id, full_name')
            .ilike('full_name', `%${task.assignee}%`)
            .eq('org_id', orgId);

        let userId = null;
        if (users && users.length > 0) {
            userId = users[0].id; // Use the first match
        } else {
            console.warn(`User not found: ${task.assignee}. Proceeding without assignee.`);
        }

        // Insert
        const insertPayload = {
            title: task.title,
            description: `Task: ${task.title}`,
            assigned_to: userId,
            project_id: project.id,
            org_id: orgId,
            due_date: task.dueDate,
            priority: task.priority,
            allocated_hours: task.hours,
            status: task.lifecycle === 'completed' ? 'completed' : 'in_progress',
            lifecycle_state: task.lifecycle === 'completed' ? 'deployment' : task.lifecycle,
            // For 'completed', we can set sub_state to something sensible or leave null
            sub_state: 'in_progress',
            phase_validations: task.lifecycle === 'completed' ? {
                // Mock a completed validation for all phases? or just the last?
                // Let's just set status to completed.
            } : {}
        };

        // If we want the badges to show green, we might need to populate phase_validations
        // But 'status: completed' usually overrides.

        // Check for existing task to avoid duplicates? (optional, ignoring for now)

        const { error: iError } = await supabase
            .from('tasks')
            .insert(insertPayload);

        if (iError) {
            console.error(`Error inserting task "${task.title}":`, iError.message);
        } else {
            console.log(`Inserted task: ${task.title}`);
        }
    }

    console.log('Done.');
}

seed();

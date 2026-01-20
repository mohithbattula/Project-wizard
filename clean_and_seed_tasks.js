
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const tasksData = [
    { title: "Submit the transcript", assignee: "Kota Abhiram", lifecycle: "deployment", dueDate: "2026-01-07", hours: 1, priority: "medium" },
    { title: "Landing Page", assignee: "Meesala Siddhartha", lifecycle: "design_guidance", dueDate: "2026-01-13", hours: 8, priority: "medium" },
    { title: "Research on Projects allocation", assignee: "Vanapalli Jaswanth", lifecycle: "build_guidance", dueDate: "2026-01-08", hours: 3, priority: "medium" },
    { title: "Course player page", assignee: "Thummala Pramod Kumar", lifecycle: "build_guidance", dueDate: "2026-01-12", hours: 8, priority: "medium" },
    { title: "Simulation exercises and questionnaire", assignee: "Patan Nawaz khan", lifecycle: "completed", dueDate: "2026-01-07", hours: 10, priority: "medium" },
    { title: "Tutor dashboard", assignee: "Kanchuboyina Kusuma Latha", lifecycle: "design_guidance", dueDate: "2026-01-12", hours: 8, priority: "medium" },
    { title: "Persona Profiles feature implementation", assignee: "Vanapalli Jaswanth", lifecycle: "completed", dueDate: "2026-01-07", hours: 10, priority: "high" }
];

async function seed() {
    console.log('Starting Clean & Seed...');

    // 1. Get Project
    const { data: projects, error: pError } = await supabase
        .from('projects')
        .select('id, name, org_id')
        .ilike('name', 'project 1');

    if (pError || !projects || projects.length === 0) {
        console.error('Project not found or error:', pError);
        return;
    }

    const project = projects[0];
    console.log(`Found project: ${project.name}`);
    const orgId = project.org_id;

    // 2. Clear existing tasks for this project (to avoid duplicates from previous run)
    const { error: dError } = await supabase
        .from('tasks')
        .delete()
        .eq('project_id', project.id);

    if (dError) {
        console.error('Error clearing tasks:', dError);
        return;
    }
    console.log('Cleared existing tasks for Project 1.');

    // 3. Insert Tasks
    for (const task of tasksData) {
        // Find User
        const { data: users } = await supabase
            .from('profiles')
            .select('id, full_name')
            .ilike('full_name', `%${task.assignee}%`)
            .eq('org_id', orgId);

        let userId = null;
        if (users && users.length > 0) {
            userId = users[0].id;
        } else {
            console.warn(`User not found: ${task.assignee}`);
        }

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
            sub_state: 'in_progress'
        };

        // Add logic to make 'completed' look 'green' if needed, mostly handled by status
        if (task.lifecycle === 'completed') {
            insertPayload.status = 'completed';
        }

        const { error: iError } = await supabase.from('tasks').insert(insertPayload);
        if (iError) console.error(`Error inserting ${task.title}:`, iError.message);
        else console.log(`Inserted: ${task.title}`);
    }
    console.log('Seed Complete.');
}

seed();

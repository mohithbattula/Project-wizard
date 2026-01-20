
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing credentials');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Tasks to be added
// changed critical to high
const janmasethuTasks = [
    { title: "Requirements Gathering", assignee: "Kota Abhiram", lifecycle: "completed", hours: 40, priority: "high" },
    { title: "System Architecture Design", assignee: "Meesala Siddhartha", lifecycle: "completed", hours: 24, priority: "high" },
    { title: "Frontend Implementation", assignee: "Vanapalli Jaswanth", lifecycle: "build_guidance", hours: 120, priority: "medium" },
    { title: "Backend API Development", assignee: "Thummala Pramod Kumar", lifecycle: "build_guidance", hours: 120, priority: "medium" },
    { title: "Database Schema Design", assignee: "Patan Nawaz khan", lifecycle: "completed", hours: 16, priority: "medium" },
    { title: "User Acceptance Testing", assignee: "Kanchuboyina Kusuma Latha", lifecycle: "deployment", hours: 40, priority: "high" },
    { title: "Production Deployment", assignee: "Vanapalli Jaswanth", lifecycle: "deployment", hours: 8, priority: "high" }
];

async function seed() {
    // 1. Find an Org ID from existing projects
    const { data: existingProjects, error: exError } = await supabase.from('projects').select('*').limit(1);

    if (exError || !existingProjects || existingProjects.length === 0) {
        console.error("No existing projects found (or error).", exError);
        return;
    }

    // Use first project's org
    const orgId = existingProjects[0]?.org_id;
    // user owner_id if present, else null
    const createdBy = existingProjects[0]?.owner_id || existingProjects[0]?.created_by || null;

    console.log(`Using Org ID: ${orgId}`);

    // 2. Check/Create Janmasethu Project
    let { data: projects, error: pError } = await supabase.from('projects').select('*').ilike('name', 'Janmasethu');
    let project;

    if (!projects || projects.length === 0) {
        console.log("Creating Janmasethu project...");
        const insertPayload = {
            name: "Janmasethu",
            description: "Janmasethu Development Project",
            status: "active",
            org_id: orgId
        };
        if (createdBy) insertPayload.owner_id = createdBy;

        const { data: newProject, error } = await supabase.from('projects').insert(insertPayload).select().single();

        if (error) {
            console.error("Error creating Janmasethu project:", error);
            console.error(error);
            return;
        }
        project = newProject;
    } else {
        project = projects[0];
        console.log("Janmasethu project already exists:", project.id);
        if (project.status !== 'active') {
            await supabase.from('projects').update({ status: 'active' }).eq('id', project.id);
            console.log("Set project status to active.");
        }
    }

    // 3. Add Tasks
    console.log(`Adding tasks to project ${project.name}...`);
    for (const task of janmasethuTasks) {
        // Check for duplicate
        const { data: existingTasks } = await supabase.from('tasks')
            .select('id')
            .eq('project_id', project.id)
            .ilike('title', task.title);

        if (existingTasks && existingTasks.length > 0) {
            console.log(`Task "${task.title}" already exists. Skipping.`);
            continue;
        }

        // Find user
        const { data: users } = await supabase.from('profiles').select('id').ilike('full_name', `%${task.assignee}%`).limit(1);
        const userId = users && users.length > 0 ? users[0].id : null;

        if (!userId) console.warn(`User ${task.assignee} not found, assigning to null`);

        const insertPayload = {
            title: task.title,
            description: `Task: ${task.title}`,
            assigned_to: userId,
            project_id: project.id,
            org_id: orgId,
            status: task.lifecycle === 'completed' ? 'completed' : 'in_progress',
            priority: task.priority,
            allocated_hours: task.hours,
            lifecycle_state: task.lifecycle,
            sub_state: 'in_progress'
        };

        const { error } = await supabase.from('tasks').insert(insertPayload);
        if (error) console.error(`Failed to insert ${task.title}:`, error.message);
        else console.log(`Inserted: ${task.title}`);
    }
    console.log("Done.");
}

seed();

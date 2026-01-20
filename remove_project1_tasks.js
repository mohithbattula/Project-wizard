
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function removeTasks() {
    console.log('Finding "project 1"...');

    // 1. Get Project ID
    const { data: projects, error: pError } = await supabase
        .from('projects')
        .select('id, name')
        .ilike('name', 'project 1');

    if (pError) {
        console.error('Error fetching project:', pError);
        return;
    }

    if (!projects || projects.length === 0) {
        console.log('Project "project 1" not found. Nothing to delete.');
        return;
    }

    const project = projects[0];
    console.log(`Found project: ${project.name} (${project.id})`);

    // 2. Delete Tasks
    console.log(`Deleting all tasks for project ${project.id}...`);
    const { error: dError, count } = await supabase
        .from('tasks')
        .delete({ count: 'exact' })
        .eq('project_id', project.id);

    if (dError) {
        console.error('Error deleting tasks:', dError);
    } else {
        console.log(`Successfully deleted ${count !== null ? count : 'some'} tasks from "${project.name}".`);
    }
}

removeTasks();

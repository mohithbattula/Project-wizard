
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function deleteDummyProjects() {
    console.log('Searching for dummy projects...');

    // Names to look for
    const targetNames = ['fix test', 'test project 1', 'fix project'];

    // 1. Find Projects
    const { data: projects, error: pError } = await supabase
        .from('projects')
        .select('id, name')
        .in('name', ['Fix Test', 'Test Project 1', 'fix project', 'Fix project']); // Try exact matches or variations if needed.
    // Better: use ilike for each

    // Since .or with ilike is complex, let's fetch all and filter or make multiple queries. 
    // Given the small number, fetching all active/deactivated might be fine, but let's try .or

    const { data: searchResults, error: sError } = await supabase
        .from('projects')
        .select('id, name')
        .or(`name.ilike.Fix Test,name.ilike.Test Project 1,name.ilike.fix project`);

    if (sError) {
        console.error('Error finding projects:', sError);
        return;
    }

    if (!searchResults || searchResults.length === 0) {
        console.log('No matching projects found.');
        return;
    }

    console.log('Found projects to delete:', searchResults.map(p => p.name));

    const projectIds = searchResults.map(p => p.id);

    // 2. Delete Tasks
    const { error: tError } = await supabase
        .from('tasks')
        .delete()
        .in('project_id', projectIds);

    if (tError) console.error('Error deleting tasks:', tError);
    else console.log('Deleted related tasks.');

    // 3. Delete Members
    const { error: mError } = await supabase
        .from('project_members')
        .delete()
        .in('project_id', projectIds);

    if (mError) console.error('Error deleting members:', mError);
    else console.log('Deleted related members.');

    // 4. Delete Projects
    const { error: dError } = await supabase
        .from('projects')
        .delete()
        .in('id', projectIds);

    if (dError) {
        console.error('Error deleting projects:', dError);
    } else {
        console.log('Successfully deleted projects.');
    }
}

deleteDummyProjects();

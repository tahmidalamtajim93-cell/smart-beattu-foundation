// One definition per admin module: table, columns, form fields and filters.
const opts = (...v) => v;
export const entities = {
  members: {
    title: 'Members', one: 'Member', order: 'created_at.desc', name: 'full_name',
    columns: ['member_code', 'full_name', 'phone', 'joining_date', 'status'],
    filters: ['status'], dateField: 'joining_date', profile: true, idCard: true,
    fields: [
      { k: 'full_name', l: 'Full name', req: true },
      { k: 'phone', l: 'Phone number', type: 'tel' },
      { k: 'email', l: 'Email', type: 'email' },
      { k: 'blood_group', l: 'Blood group', type: 'select', options: opts('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') },
      { k: 'joining_date', l: 'Joining date', type: 'date', req: true, today: true },
      { k: 'status', l: 'Membership status', type: 'select', options: opts('active', 'inactive', 'suspended'), req: true, def: 'active' },
      { k: 'address', l: 'Address', type: 'textarea' },
      { k: 'photo_path', l: 'Member photo', type: 'file', bucket: 'private', folder: 'members', accept: 'image/png,image/jpeg,image/webp' },
    ],
  },
  donors: {
    title: 'Donors', one: 'Donor', order: 'name.asc', name: 'name', profile: true,
    columns: ['name', 'phone', 'email', 'address'], history: { table: 'donations', fk: 'donor_id' },
    fields: [
      { k: 'name', l: 'Donor name', req: true },
      { k: 'phone', l: 'Phone', type: 'tel' },
      { k: 'email', l: 'Email', type: 'email' },
      { k: 'member_id', l: 'Linked member', type: 'ref', ref: 'members', refName: 'full_name' },
      { k: 'address', l: 'Address', type: 'textarea' },
    ],
  },
  donations: {
    title: 'Donations', one: 'Donation', order: 'donation_date.desc', name: 'amount', profile: true,
    columns: ['donation_date', 'donor_id', 'category', 'payment_method', 'reference', 'amount'],
    filters: ['payment_method', 'category'], dateField: 'donation_date', total: 'amount',
    fields: [
      { k: 'donor_id', l: 'Donor', type: 'ref', ref: 'donors', refName: 'name', req: true, hint: 'Add new donors on the Donors page.' },
      { k: 'amount', l: 'Amount (৳)', type: 'money', req: true },
      { k: 'donation_date', l: 'Donation date', type: 'date', req: true, today: true },
      { k: 'payment_method', l: 'Payment method', type: 'select', options: opts('cash', 'bkash', 'nagad', 'bank_transfer'), req: true, def: 'cash' },
      { k: 'category', l: 'Category', type: 'suggest', options: opts('General', 'Zakat', 'Sadaqah', 'Membership fee', 'Project fund', 'Emergency relief'), req: true, def: 'General' },
      { k: 'reference', l: 'Transaction reference' },
      { k: 'project_id', l: 'Project', type: 'ref', ref: 'projects', refName: 'name' },
      { k: 'note', l: 'Note', type: 'textarea' },
    ],
  },
  expenses: {
    title: 'Expenses', one: 'Expense', order: 'expense_date.desc', name: 'description', profile: true,
    columns: ['expense_date', 'category', 'description', 'responsible_person', 'amount'],
    filters: ['category'], dateField: 'expense_date', total: 'amount',
    fields: [
      { k: 'category', l: 'Category', type: 'suggest', options: opts('Programme', 'Relief', 'Education', 'Health', 'Office', 'Transport', 'Event'), req: true },
      { k: 'amount', l: 'Amount (৳)', type: 'money', req: true },
      { k: 'expense_date', l: 'Date', type: 'date', req: true, today: true },
      { k: 'responsible_person', l: 'Responsible person' },
      { k: 'project_id', l: 'Project', type: 'ref', ref: 'projects', refName: 'name' },
      { k: 'description', l: 'Description', type: 'textarea', req: true },
      { k: 'receipt_path', l: 'Receipt attachment', type: 'file', bucket: 'private', folder: 'receipts', accept: 'image/png,image/jpeg,image/webp,application/pdf' },
    ],
  },
  projects: {
    title: 'Projects', one: 'Project', order: 'created_at.desc', name: 'name', profile: true,
    columns: ['name', 'budget', 'start_date', 'end_date', 'progress', 'status'],
    filters: ['status'], dateField: 'start_date',
    fields: [
      { k: 'name', l: 'Project name', req: true },
      { k: 'status', l: 'Status', type: 'select', options: opts('planned', 'ongoing', 'completed', 'cancelled'), req: true, def: 'planned' },
      { k: 'budget', l: 'Budget (৳)', type: 'money', min: 0, def: 0, req: true },
      { k: 'progress', l: 'Progress (%)', type: 'number', min: 0, max: 100, def: 0, req: true },
      { k: 'start_date', l: 'Start date', type: 'date' },
      { k: 'end_date', l: 'End date', type: 'date' },
      { k: 'description', l: 'Description', type: 'textarea' },
      { k: 'image_path', l: 'Project image', type: 'file', bucket: 'media', folder: 'projects', accept: 'image/png,image/jpeg,image/webp' },
      { k: 'is_public', l: 'Show on public website', type: 'check', def: true },
    ],
  },
  events: {
    title: 'Events', one: 'Event', order: 'event_date.desc', name: 'title', profile: true,
    columns: ['event_date', 'title', 'location', 'status'], filters: ['status'], dateField: 'event_date',
    children: { title: 'Participants', table: 'event_participants', fk: 'event_id', fields: [{ k: 'name', l: 'Name', req: true }, { k: 'phone', l: 'Phone', type: 'tel' }] },
    fields: [
      { k: 'title', l: 'Event title', req: true },
      { k: 'event_date', l: 'Event date', type: 'date', req: true, today: true },
      { k: 'location', l: 'Location' },
      { k: 'status', l: 'Status', type: 'select', options: opts('upcoming', 'ongoing', 'completed', 'cancelled'), req: true, def: 'upcoming' },
      { k: 'description', l: 'Description', type: 'textarea' },
      { k: 'is_public', l: 'Show on public website', type: 'check', def: true },
    ],
  },
  volunteers: {
    title: 'Volunteers', one: 'Volunteer', order: 'name.asc', name: 'name', profile: true,
    columns: ['name', 'phone', 'skills', 'status'], filters: ['status'],
    children: { title: 'Assigned projects', table: 'volunteer_assignments', fk: 'volunteer_id', fields: [{ k: 'project_id', l: 'Project', type: 'ref', ref: 'projects', refName: 'name', req: true }] },
    fields: [
      { k: 'name', l: 'Name', req: true },
      { k: 'phone', l: 'Phone', type: 'tel' },
      { k: 'email', l: 'Email', type: 'email' },
      { k: 'status', l: 'Status', type: 'select', options: opts('active', 'inactive'), req: true, def: 'active' },
      { k: 'skills', l: 'Skills' },
      { k: 'address', l: 'Address', type: 'textarea' },
    ],
  },
  gallery: {
    title: 'Gallery', one: 'Photo', order: 'created_at.desc', name: 'title', profile: true,
    columns: ['title', 'in_slider'],
    fields: [
      { k: 'title', l: 'Caption', req: true },
      { k: 'image_path', l: 'Photo', type: 'file', bucket: 'media', folder: 'gallery', accept: 'image/png,image/jpeg,image/webp', req: true },
      { k: 'video_url', l: 'Video link (optional, https://…)', type: 'url' },
      { k: 'in_slider', l: 'Show in the big home page slider', type: 'check', def: false },
    ],
  },
  leaders: {
    title: 'Committee', one: 'Person', order: 'sort_order.asc', name: 'name', profile: true,
    columns: ['sort_order', 'name', 'designation', 'phone'],
    fields: [
      { k: 'name', l: 'Name', req: true },
      { k: 'designation', l: 'Designation', req: true },
      { k: 'sort_order', l: 'Display order', type: 'number', min: 0, def: 1, req: true },
      { k: 'phone', l: 'Phone (shown publicly)', type: 'tel' },
      { k: 'email', l: 'Email (shown publicly)', type: 'email' },
      { k: 'facebook_url', l: 'Facebook link', type: 'url' },
      { k: 'message', l: 'Message (বাণী)', type: 'textarea' },
      { k: 'photo_path', l: 'Photo', type: 'file', bucket: 'media', folder: 'leaders', accept: 'image/png,image/jpeg,image/webp' },
    ],
  },
  links: {
    title: 'Links', one: 'Link', order: 'sort_order.asc', name: 'title', profile: true,
    columns: ['sort_order', 'title', 'url'],
    fields: [
      { k: 'title', l: 'Title', req: true },
      { k: 'url', l: 'Web address (https://…)', type: 'url', req: true },
      { k: 'sort_order', l: 'Display order', type: 'number', min: 0, def: 1, req: true },
    ],
  },
  notices: {
    title: 'Notices', one: 'Notice', order: 'notice_date.desc', name: 'title', profile: true,
    columns: ['notice_date', 'title', 'is_important', 'is_published', 'is_archived'],
    filters: ['is_archived'], dateField: 'notice_date',
    fields: [
      { k: 'title', l: 'Title', req: true },
      { k: 'notice_date', l: 'Notice date', type: 'date', req: true, today: true },
      { k: 'body', l: 'Notice text', type: 'textarea', req: true },
      { k: 'is_important', l: 'Important announcement', type: 'check', def: false },
      { k: 'is_published', l: 'Published on public website', type: 'check', def: true },
      { k: 'is_archived', l: 'Move to archive', type: 'check', def: false },
    ],
  },
};

// Which admin pages each role can open. The database enforces the same rules.
const everything = ['dashboard', 'members', 'donors', 'donations', 'expenses', 'projects', 'events', 'volunteers', 'notices', 'gallery', 'leaders', 'links', 'reports', 'settings'];
export const access = {
  super_admin: everything,
  admin: everything,
  accountant: ['dashboard', 'donors', 'donations', 'expenses', 'reports', 'settings'],
  member: ['profile', 'settings'],
};

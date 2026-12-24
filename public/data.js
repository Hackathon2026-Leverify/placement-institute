// Used when the site runs on your own computer or your own hosting.
// (On claude.ai, "Manage site" saves companies, jobs, stories and contact details instead.)
// Entries with sample:true are placeholders. Replace them before going public.
window.SITE_DATA = {
  // Fill these in so the forms can open WhatsApp or email with the message ready.
  contact: { phone: '', email: '' },

  companies: [
    { id: 'c1', name: 'Margalla Build & Infra', industry: 'Construction', city: 'Islamabad', field: 'Engineering', roles: 'Site engineer trainee, QA/QC inspector', sample: true },
    { id: 'c2', name: 'Tarbela Digital', industry: 'Software', city: 'Islamabad', field: 'Computing & IT', roles: 'Junior developer, QA tester, IT support', sample: true },
    { id: 'c3', name: 'Saffron Health Network', industry: 'Hospitals', city: 'Lahore', field: 'Medicine & Health', roles: 'Staff nurse, Lab technologist, Physiotherapist', sample: true },
    { id: 'c4', name: 'Northbridge Pharma Labs', industry: 'Pharmaceuticals', city: 'Karachi', field: 'Pharmacy', roles: 'QC analyst, Medical representative', sample: true },
    { id: 'c5', name: 'Kestrel Capital Partners', industry: 'Finance and audit', city: 'Karachi', field: 'Accounting & Finance', roles: 'Audit trainee, Junior accountant', sample: true },
    { id: 'c6', name: 'Juniper Legal Associates', industry: 'Law firm', city: 'Lahore', field: 'Law', roles: 'Legal associate, Research intern', sample: true },
    { id: 'c7', name: 'Chenab Loom Works', industry: 'Textiles', city: 'Faisalabad', field: 'Supply chain & Operations', roles: 'Production trainee, Merchandiser', sample: true },
    { id: 'c8', name: 'Greenfield Agri Solutions', industry: 'Agriculture', city: 'Multan', field: 'Agriculture, Food & Veterinary', roles: 'Field agronomist, Farm advisor', sample: true },
    { id: 'c9', name: 'Brightpath Schools Network', industry: 'Education', city: 'Peshawar', field: 'Education', roles: 'Teacher trainee, Academic coordinator', sample: true },
    { id: 'c10', name: 'Bluepine Media Studio', industry: 'Media and design', city: 'Lahore', field: 'Media, Design & Arts', roles: 'Graphic designer, Content writer', sample: true },
    { id: 'c11', name: 'Crescent Retail Group', industry: 'Retail', city: 'Rawalpindi', field: 'Business & Marketing', roles: 'Sales trainee, Marketing executive', sample: true },
    { id: 'c12', name: 'Hunza Valley Hospitality', industry: 'Hotels and tourism', city: 'Gilgit', field: 'Tourism & Hospitality', roles: 'Front office trainee, Guest relations', sample: true }
  ],

  jobs: [
    { id: 'j1', title: 'Graduate trainee engineer', company: 'Margalla Build & Infra', city: 'Islamabad', type: 'Job', field: 'Engineering', deadline: '2027-01-31', disciplines: 'BS Civil or Mechanical Engineering, fresh graduates', via: 'NUST, UET Taxila, COMSATS', details: '12-month trainee program on building and road sites.\nRotations in site supervision, QA/QC and planning.\nApply with CV and transcript by email, as given in the university notice.', sample: true },
    { id: 'j2', title: 'Junior software developer', company: 'Tarbela Digital', city: 'Islamabad', type: 'Job', field: 'Computing & IT', deadline: '2027-02-10', disciplines: 'BS Computer Science, Software Engineering or IT', via: 'FAST-NUCES, Air University, Bahria University', details: 'Build web apps with a small product team.\nShortlisted candidates take a coding test and two interviews.', sample: true },
    { id: 'j3', title: 'Staff nurse internship', company: 'Saffron Health Network', city: 'Lahore', type: 'Internship', field: 'Medicine & Health', deadline: '2027-01-25', disciplines: 'BS Nursing, final year or fresh graduates', via: 'University of Health Sciences, University of Lahore', details: 'Three-month paid internship in medical and surgical wards, with a chance of a permanent role.', sample: true },
    { id: 'j4', title: 'Quality control analyst', company: 'Northbridge Pharma Labs', city: 'Karachi', type: 'Job', field: 'Pharmacy', deadline: '2027-02-15', disciplines: 'Pharm-D, BS Chemistry or Biochemistry', via: 'University of Karachi, Dow University', details: 'Testing raw materials and finished products in the QC lab.\nKnowledge of HPLC is a plus.', sample: true },
    { id: 'j5', title: 'Audit trainee', company: 'Kestrel Capital Partners', city: 'Karachi', type: 'Internship', field: 'Accounting & Finance', deadline: '2027-02-05', disciplines: 'BBA, B.Com, BS Accounting & Finance', via: 'IBA Karachi, IoBM, University of Karachi', details: 'Six-month audit internship with client visits, working papers and Excel reporting.', sample: true },
    { id: 'j6', title: 'Legal research intern', company: 'Juniper Legal Associates', city: 'Lahore', type: 'Internship', field: 'Law', deadline: '2027-01-28', disciplines: 'LLB, 4th or 5th year students and fresh graduates', via: 'University of the Punjab, LUMS, UCP', details: 'Case research, drafting and court filings support for the corporate and civil teams.', sample: true },
    { id: 'j7', title: 'Field agronomist', company: 'Greenfield Agri Solutions', city: 'Multan', type: 'Job', field: 'Agriculture, Food & Veterinary', deadline: '2027-02-20', disciplines: 'BSc (Hons) Agriculture, Agronomy or Plant Protection', via: 'MNS University of Agriculture, BZU, UAF', details: 'Advising farmers on crop health and inputs across South Punjab. Motorbike licence required.', sample: true },
    { id: 'j8', title: 'Sales and marketing trainee', company: 'Crescent Retail Group', city: 'Rawalpindi', type: 'Job', field: 'Business & Marketing', deadline: '2027-02-12', disciplines: 'BBA, MBA or any graduate with strong communication', via: 'NUML, Fatima Jinnah Women University, Riphah', details: 'Store sales, promotions and social media campaigns. Training provided from day one.', sample: true }
  ],

  // { id:'s1', name:'', university:'', discipline:'', company:'', role:'', batch:'', quote:'' }
  stories: []
};

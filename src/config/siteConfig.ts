export const site = {
  name: 'MAKS Educational Academy',
  tagline: 'Quality education from Nursery to Grade 12, with experienced tutors and individual attention.',
  address: 'No. 28/11, Jagannatha Nagar 1st Main Rd, Near Panchali Amman Temple, Jagannatha Nagar, Arumbakkam, Chennai, Tamil Nadu 600106',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=13.073559%2C80.208403',
  phone: '+91 9840899958',
  whatsapp: '919840899958',
  email: 'jagadeesh682@gmail.com',
  social: {
  Instagram: 'https://www.instagram.com/makseducationalacademy?utm_source=qr&cnvx=MWJlcjA3aTR0bmczOQ==',
  LinkedIn: 'https://www.linkedin.com/in/jagadeesh-madhavan-4aa539125',
  Facebook: 'https://www.facebook.com/share/1ABgXT3oVq/',
},
  hours: [
    ['Monday – Saturday', '4:00 PM – 10:00 PM'],
    ['Sunday', '10:00 AM – 1:00 PM'],
  ],
};


export const courses = [
  {
    name: 'Nursery & Pre-School',
    group: 'Nursery & Elementary',
    classes: 'Pre-KG to UKG',
    subjects: 'Phonics, alphabet recognition, numbers, basic vocabulary, writing skills, motor skills and early learning.'
  },
  {
    name: 'Tamil Nadu State Board Coaching',
    group: 'State Board',
    classes: 'Grades 1–12',
    subjects: 'Grades 1–5: English, Tamil, Mathematics and Environmental Studies. Grades 6–10: English, Tamil, Mathematics, Science and Social Science. Grades 11–12: Stream-based subject coaching including Commerce, Accountancy, Mathematics, Physics, Chemistry and Biology, subject to availability.'
  },
  {
    name: 'CBSE Board Coaching',
    group: 'CBSE',
    classes: 'Grades 1–12',
    subjects: 'Grades 1–5: English, Hindi, Mathematics and Environmental Studies. Grades 6–10: English, Hindi, Mathematics, Science and Social Science. Grades 11–12: Subject coaching including Commerce, Accountancy, Mathematics, Physics, Chemistry and Biology, subject to availability.'
  },
  {
    name: 'Higher Secondary & Specialised Subject Coaching',
    group: 'Higher Secondary',
    classes: 'Grades 11–12',
    subjects: 'Commerce, Accountancy, Mathematics, Physics, Chemistry and Biology. Individual subject coaching and additional academic support.'
  },
  {
    name: 'Spoken English Classes',
    group: 'Languages',
    classes: 'All levels',
    subjects: 'Speaking practice, grammar, vocabulary, pronunciation, reading and communication skills.'
  },
  {
    name: 'Spoken Hindi Classes',
    group: 'Languages',
    classes: 'All levels',
    subjects: 'Hindi conversation, vocabulary, grammar, reading and writing.'
  },
  {
    name: 'ICSE Board Exam Training',
    group: 'ICSE Exam Prep',
    classes: 'ICSE students',
    subjects: 'Core subject coaching, concept clarification, revision, examination preparation and mock tests.'
  },
  {
    name: 'Crash Courses & Exam Preparation',
    group: 'Special Coaching',
    classes: 'School students',
    subjects: 'Short-term intensive revision, important topics, practice tests, problem-solving and examination-focused preparation.'
  }
].map(c => ({
  ...c,
  duration: 'Contact us',
  fee: 'Contact for fees',
  mode: 'Offline – Arumbakkam'
}));


export const wa = (text: string) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
// Add only real entries. Empty lists show a short placeholder.
export const faculty: { name: string; photo: string; qualifications: string; experience: string; subjects: string }[] = [];
export const testimonials: { quote: string; by: string }[] = [];
export const popular = [
  'Tamil Nadu State Board Coaching',
  'CBSE Board Coaching',
  'Higher Secondary & Specialised Subject Coaching'
];

export const about = {
  history: 'Maks Educational Academy has been providing quality education for over 21 years. We have well-trained and experienced tutors who help students build strong academic foundations. We conduct regular tests, monthly parent meetings and share students’ marks and progress with parents. SMS alerts keep parents informed about important updates. With small batch sizes and individual attention, we ensure every student receives the guidance they need. We provide coaching for both Tamil Nadu State Board and CBSE students from Grade 1 to Grade 12.',

  mission: 'To provide quality education through experienced tutors, regular assessments and individual attention, helping every student understand concepts, build confidence and achieve academic success.',

  vision: 'To develop confident, knowledgeable and independent learners who excel in their academics and are prepared for a successful future.'
};


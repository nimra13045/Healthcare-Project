// Shared UI vocabulary; these options do not imply doctor availability.
const sorted = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'en'));
export const SPECIALIZATIONS = sorted([
  'General Physician', 'Cardiologist', 'Dermatologist', 'Neurologist', 'Pediatrician',
  'Gynecologist', 'Orthopedic Surgeon', 'ENT Specialist', 'Psychiatrist', 'Psychologist',
  'Dentist', 'Ophthalmologist', 'Gastroenterologist', 'Pulmonologist', 'Endocrinologist',
  'Nephrologist', 'Urologist', 'Oncologist', 'Rheumatologist', 'General Surgeon',
  'Neurosurgeon', 'Physiotherapist', 'Nutritionist/Dietitian', 'Radiologist', 'Pathologist',
]);
export const PAKISTANI_CITIES = sorted([
  'Abbottabad', 'Ahmedpur East', 'Arifwala', 'Attock', 'Badin', 'Bahawalnagar', 'Bahawalpur',
  'Bannu', 'Batkhela', 'Bhakkar', 'Bhalwal', 'Burewala', 'Chakwal', 'Chaman', 'Charsadda',
  'Chichawatni', 'Chiniot', 'Chishtian', 'Chitral', 'Dadu', 'Daska', 'Dera Ghazi Khan',
  'Dera Ismail Khan', 'Dera Murad Jamali', 'Dipalpur', 'Faisalabad', 'Ghotki', 'Gilgit',
  'Gojra', 'Gujar Khan', 'Gujranwala', 'Gujrat', 'Gwadar', 'Hafizabad', 'Hangu', 'Haripur',
  'Haroonabad', 'Hasilpur', 'Hassan Abdal', 'Haveli Lakha', 'Hyderabad', 'Islamabad',
  'Jacobabad', 'Jaranwala', 'Jhang', 'Jhelum', 'Kamalia', 'Kamoke', 'Karachi', 'Karak',
  'Kasur', 'Khairpur', 'Khanewal', 'Khanpur', 'Kharian', 'Khushab', 'Khuzdar', 'Kohat',
  'Kot Addu', 'Kotli', 'Kotri', 'Lahore', 'Lakki Marwat', 'Larkana', 'Layyah', 'Lodhran',
  'Loralai', 'Mandi Bahauddin', 'Mansehra', 'Mardan', 'Matiari', 'Mian Channu', 'Mianwali',
  'Mingora', 'Mirpur (AJK)', 'Mirpur Khas', 'Moro', 'Multan', 'Muridke', 'Murree',
  'Muzaffarabad', 'Muzaffargarh', 'Nankana Sahib', 'Narowal', 'Naushahro Feroze',
  'Nawabshah', 'Nowshera', 'Okara', 'Pakpattan', 'Panjgur', 'Pasrur', 'Pattoki', 'Peshawar',
  'Pishin', 'Quetta', 'Rahim Yar Khan', 'Rajanpur', 'Rawalakot', 'Rawalpindi', 'Renala Khurd',
  'Sadiqabad', 'Sahiwal', 'Sakrand', 'Sambrial', 'Samundri', 'Sanghar', 'Sargodha',
  'Shahdadkot', 'Shahdadpur', 'Shakargarh', 'Sheikhupura', 'Shikarpur', 'Shorkot', 'Sialkot',
  'Sibi', 'Skardu', 'Sukkur', 'Swabi', 'Talagang', 'Tando Adam', 'Tando Allahyar',
  'Tando Muhammad Khan', 'Tank', 'Taxila', 'Thatta', 'Toba Tek Singh', 'Turbat', 'Umerkot',
  'Vehari', 'Wah Cantt', 'Wazirabad', 'Zhob', 'Ziarat',
]);
const key = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
const specialties: Record<string, string> = {
  cardiology:'Cardiologist', dermatology:'Dermatologist', neurology:'Neurologist',
  pediatrics:'Pediatrician', paediatrics:'Pediatrician', paediatrician:'Pediatrician',
  gynecology:'Gynecologist', gynaecology:'Gynecologist', gynaecologist:'Gynecologist',
  orthopedics:'Orthopedic Surgeon', orthopaedics:'Orthopedic Surgeon',
  psychiatry:'Psychiatrist', psychology:'Psychologist', dentistry:'Dentist',
  ophthalmology:'Ophthalmologist', gastroenterology:'Gastroenterologist',
  pulmonology:'Pulmonologist', endocrinology:'Endocrinologist', nephrology:'Nephrologist',
  urology:'Urologist', oncology:'Oncologist', rheumatology:'Rheumatologist',
  'general surgery':'General Surgeon', neurosurgery:'Neurosurgeon', physiotherapy:'Physiotherapist',
  nutritionist:'Nutritionist/Dietitian', dietitian:'Nutritionist/Dietitian',
  radiology:'Radiologist', pathology:'Pathologist', ent:'ENT Specialist',
  'general medicine':'General Physician',
};
export function canonicalSpecialization(value: string) {
  return specialties[key(value)] || SPECIALIZATIONS.find(v => key(v) === key(value)) || value.trim();
}
export function canonicalCity(value: string) {
  const clean = value.replace(/,\s*Pakistan\s*$/i, '').trim();
  const aliases: Record<string,string> = { 'mirpur ajk':'Mirpur (AJK)', 'shaheed benazirabad':'Nawabshah', 'd.g. khan':'Dera Ghazi Khan' };
  return aliases[key(clean)] || PAKISTANI_CITIES.find(v => key(v) === key(clean)) || clean;
}
export function searchOptions(base: string[], stored: string[], canonical: (v:string)=>string) {
  return sorted([...base, ...stored.filter(Boolean).map(canonical)]);
}
export function doctorSearchUrl(search: string, specialization: string, city: string) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('q', search.trim());
  if (specialization) params.set('specialization', canonicalSpecialization(specialization));
  if (city) params.set('city', canonicalCity(city));
  return '/finddoctor' + (params.size ? '?' + params.toString() : '');
}
export function matchesDoctorSearch(doctor: {name:string;specialty:string;city:string}, search:string, selected:string[], city:string) {
  const query=key(search);
  return (!query || key(doctor.name).includes(query) || key(doctor.specialty).includes(query) || key(canonicalSpecialization(doctor.specialty)).includes(query))
    && (!selected.length || selected.some(v=>key(canonicalSpecialization(v))===key(canonicalSpecialization(doctor.specialty))))
    && (!city || key(canonicalCity(city))===key(canonicalCity(doctor.city)));
}

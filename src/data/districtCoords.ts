/**
 * Approximate [longitude, latitude] for the districts and cities that appear
 * in the presence data, used to place dots inside the state spotlight.
 *
 * ── Status: seed data, not authoritative ──
 * These are district-headquarters coordinates entered by hand to make the
 * district view usable now. They are good enough to put a dot in the right
 * part of a state; they are NOT survey-grade, and the long tail of villages
 * in the source sheets has no entry at all.
 *
 * Anything missing here is reported in the UI as "not mapped", and any
 * coordinate that falls outside the selected state's border is rejected at
 * render time — so a mis-stated row can never draw a dot in the wrong place.
 *
 * Keys are `<state ISO code>|<district name as spelled here>`; lookup is
 * spelling-insensitive via the same normalisation used for de-duplication.
 *
 * State codes: this table uses IN-TS, IN-CG, IN-UK. The lookup also accepts
 * IN-TG, IN-CT, IN-UT (see STATE_CODE_ALIASES), so either set works.
 */

import { districtKey } from "../lib/districtNames";

const RAW_COORDS: Record<string, [number, number]> = {
  // ── Andhra Pradesh ──
  "IN-AP|Eluru": [81.1, 16.71],
  "IN-AP|Chittoor": [79.12, 13.22],
  "IN-AP|Nellore": [79.99, 14.44],
  "IN-AP|Anantapur": [77.6, 14.68],
  "IN-AP|Kadapa": [78.82, 14.47],
  "IN-AP|Vijayawada": [80.65, 16.51],
  "IN-AP|Guntur": [80.44, 16.31],
  "IN-AP|Kurnool": [78.01, 15.83],
  "IN-AP|Prakasam": [80.05, 15.51],
  "IN-AP|East Godavari": [82.24, 16.99],
  "IN-AP|West Godavari": [81.52, 16.54],
  "IN-AP|Tirupati": [79.42, 13.63],
  "IN-AP|Visakhapatnam": [83.22, 17.69],
  "IN-AP|Krishna": [81.13, 16.17],
  "IN-AP|Nandyal": [78.48, 15.48],
  "IN-AP|NTR": [80.65, 16.51],
  "IN-AP|Konaseema": [82.01, 16.58],
  "IN-AP|Bapatla": [80.47, 15.9],
  "IN-AP|Kanigiri": [79.51, 15.4],
  "IN-AP|Palnadu": [79.93, 16.23],
  "IN-AP|Annamayya": [78.75, 14.06],
  "IN-AP|Sri Sathya Sai": [77.81, 14.17],
  "IN-AP|Srikakulam": [83.9, 18.3],
  "IN-AP|Vizianagaram": [83.42, 18.12],
  "IN-AP|Rajahmundry": [81.78, 17.0],
  "IN-AP|Nagari": [79.59, 13.32],
  "IN-AP|Tangutur": [80.05, 15.25],
  "IN-AP|Nizampatnam": [80.66, 15.9],
  "IN-AP|Vontimitta": [79.026, 14.396],
  "IN-AP|Madugulam": [82.815, 17.916],
  "IN-AP|Yerramitta": [79.429, 13.644],
  "IN-AP|Tanuka WG": [81.676, 16.753],
  "IN-AP|Bapulapadu": [80.953, 16.633],
  "IN-AP|Chennekothapalli": [77.629, 14.285],
  "IN-AP|Ongole": [80.05, 15.506],
  "IN-AP|GODAVARI": [81.715, 16.996],
  // Corrected: Vijayalakshmipuram is in the Nagari area (Chittoor district).
  "IN-AP|VIJAYALAKSHMIPURAM": [79.58, 13.33],
  // Corrected latitude.
  "IN-AP|Nidadavolu Mandal": [81.67, 16.91],
  "IN-AP|Ghantashala": [80.946, 16.17],
  "IN-AP|Kollipara": [80.75, 16.289],
  "IN-AP|Para Vada": [83.084, 17.629],
  "IN-AP|Rangampeta": [81.985, 17.084],
  "IN-AP|Hanuman Junction": [80.972, 16.636],
  "IN-AP|Machavaram": [79.867, 16.571],
  // Corrected latitude (was 17.113, which falls across the Telangana border).
  "IN-AP|Tiruvuru": [80.61, 16.9],
  "IN-AP|Manglari": [80.569, 16.432],
  "IN-AP|Kalikiri": [78.802, 13.648],
  "IN-AP|Gajulamandyam": [79.6, 13.63],
  "IN-AP|Bhimavaram": [81.52, 16.54],

  // ── Arunachal Pradesh ──
  "IN-AR|East Siang": [95.33, 28.07],
  "IN-AR|Changlang": [95.73, 27.13],
  "IN-AR|Papum Pare": [93.62, 27.17],
  "IN-AR|Namsai": [96.016, 27.714],

  // ── Assam ──
  "IN-AS|Dibrugarh": [94.9, 27.47],
  "IN-AS|Guwahati": [91.75, 26.14],
  "IN-AS|Tezpur": [92.79, 26.63],
  "IN-AS|Golaghat": [93.96, 26.51],
  "IN-AS|Karbi Anglong": [93.43, 25.84],
  "IN-AS|Hojai": [92.86, 26.0],
  "IN-AS|Mujali": [92.68, 26.35],
  "IN-AS|Silchar": [92.788, 24.83],
  "IN-AS|Khanapara": [91.82, 26.12],

  // ── Bihar ──
  "IN-BR|Nalanda": [85.52, 25.2],
  "IN-BR|Samastipur": [85.78, 25.86],
  "IN-BR|Gaya": [85.0, 24.8],
  "IN-BR|Darbhanga": [85.9, 26.17],
  "IN-BR|Madhepura": [86.79, 25.92],
  "IN-BR|Vaishali": [85.21, 25.68],
  "IN-BR|Aurangabad": [84.37, 24.75],
  "IN-BR|Begusarai": [86.13, 25.42],
  "IN-BR|Jamui": [86.22, 24.93],
  "IN-BR|Nawada": [85.54, 24.89],
  "IN-BR|Purnea": [87.47, 25.78],
  "IN-BR|Rohtas": [84.02, 24.95],
  "IN-BR|Patna": [85.14, 25.59],
  "IN-BR|BHAGALPUR": [87.13, 25.286],
  "IN-BR|Chakai": [86.413, 24.54],
  "IN-BR|Khagaria": [86.47, 25.5],

  // ── Chandigarh ──
  "IN-CH|Chandigarh": [76.78, 30.73],

  // ── Chhattisgarh ──
  "IN-CG|Raipur": [81.63, 21.25],
  "IN-CG|Jashpur": [84.14, 22.89],
  "IN-CG|Bilaspur": [82.14, 22.08],
  "IN-CG|Surguja": [83.19, 23.12],
  "IN-CG|Durg": [81.401, 21.198],
  "IN-CG|Lailunga": [83.38, 22.45],

  // ── Delhi ──
  "IN-DL|Delhi": [77.21, 28.64],
  "IN-DL|Asola": [77.23, 28.47],

  // ── Goa ──
  "IN-GA|Panaji": [73.83, 15.49],

  // ── Gujarat ──
  "IN-GJ|Dang": [73.68, 20.76],
  "IN-GJ|Ahmedabad": [72.58, 23.03],
  "IN-GJ|Bhavnagar": [72.15, 21.76],
  "IN-GJ|Dahod": [74.26, 22.84],
  "IN-GJ|Gandhinagar": [72.63, 23.22],
  "IN-GJ|Morbi": [70.84, 22.82],
  "IN-GJ|Amreli": [71.22, 21.6],
  "IN-GJ|Jamnagar": [70.07, 22.47],
  "IN-GJ|Kutch": [69.86, 23.25],
  "IN-GJ|KUCCH": [69.86, 23.25],
  "IN-GJ|junagarh": [70.333, 21.25],
  "IN-GJ|Rajkot": [70.8, 22.3],
  "IN-GJ|Valsad": [72.93, 20.61],
  "IN-GJ|Anand": [72.93, 22.56],
  "IN-GJ|Dwarka": [68.97, 22.24],
  "IN-GJ|Kheda": [72.68, 22.75],
  "IN-GJ|Vadodara": [73.19, 22.31],
  "IN-GJ|Surat": [72.83, 21.17],
  "IN-GJ|Suraj": [72.309, 23.39],
  "IN-GJ|Pali": [72.317, 23.748],
  "IN-GJ|Petlad": [72.8, 22.48],
  "IN-GJ|Dantali": [72.8, 22.47], // assumes Dantali near Petlad

  // ── Haryana ──
  "IN-HR|Faridabad": [77.31, 28.41],
  "IN-HR|Gurugram": [77.03, 28.46],
  "IN-HR|Panchkula": [76.86, 30.69],
  "IN-HR|Ambala": [76.78, 30.38],
  "IN-HR|Sonipat": [77.02, 28.99],
  "IN-HR|Sirohi": [77.18, 28.321],

  // ── Himachal Pradesh ──
  "IN-HP|Kullu": [77.11, 31.96],
  "IN-HP|Hamirpur": [76.52, 31.69],
  "IN-HP|Shimla": [77.17, 31.1],
  "IN-HP|Mandi": [76.93, 31.71],
  "IN-HP|Salon": [76.121, 32.629],
  "IN-HP|Dharamshala": [76.32, 32.22],

  // ── Jammu & Kashmir ──
  "IN-JK|Ramban": [75.24, 33.24],
  "IN-JK|Pulwama": [74.9, 33.87],
  "IN-JK|Srinagar": [74.8, 34.08],
  "IN-JK|Kishtwar": [75.77, 33.31],
  "IN-JK|Bandipora": [74.65, 34.42],
  "IN-JK|Jammu": [74.86, 32.73],
  "IN-JK|Kathua": [75.52, 32.37],
  "IN-JK|Kupwara": [74.26, 34.53],
  "IN-JK|Tangdar": [74.0, 34.52],

  // ── Ladakh ──
  "IN-LA|Kargil": [76.13, 34.56],

  // ── Jharkhand ──
  "IN-JH|Ranchi": [85.33, 23.34],
  "IN-JH|Daltonganj": [84.07, 24.04],
  "IN-JH|Lohardaga": [84.68, 23.43],
  "IN-JH|Dhanbad": [86.43, 23.8],
  "IN-JH|Giridih": [86.3, 24.19],
  "IN-JH|Latehar": [84.5, 23.74],

  // ── Karnataka ──
  "IN-KA|Bengaluru": [77.59, 12.97],
  "IN-KA|Kolar": [78.13, 13.14],
  "IN-KA|Kalaburagi": [76.84, 17.33],
  "IN-KA|Chikkaballapur": [77.73, 13.43],
  "IN-KA|Koppal": [76.15, 15.35],
  "IN-KA|Bidar": [77.52, 17.91],
  "IN-KA|Gadag": [75.63, 15.43],
  "IN-KA|Shivamogga": [75.57, 13.93],
  "IN-KA|Doddaballapura": [77.54, 13.29],
  "IN-KA|Hassan": [76.1, 13.01],
  "IN-KA|Mandya": [76.9, 12.52],
  "IN-KA|Mysore": [76.64, 12.3],
  "IN-KA|Tumkur": [77.1, 13.34],
  "IN-KA|Udupi": [74.75, 13.34],
  "IN-KA|Kampli": [76.6, 15.4],
  "IN-KA|Belagavi": [74.5, 15.85],
  "IN-KA|KOTTUR": [76.225, 14.824],
  "IN-KA|Dumba Colony": [75.01, 15.46],
  "IN-KA|SULIKUNTE": [78.119, 13.039],
  "IN-KA|Kadampur": [75.695, 16.211],
  "IN-KA|Chikmaglur": [75.77, 13.32],

  // ── Kerala ──
  "IN-KL|Kadappilaril": [76.52, 9.59],

  // ── Madhya Pradesh ──
  "IN-MP|Indore": [75.86, 22.72],
  "IN-MP|Dhar": [75.3, 22.6],
  "IN-MP|Betul": [77.9, 21.91],
  "IN-MP|Bhopal": [77.41, 23.26],
  "IN-MP|Burhanpur": [76.23, 21.31],
  "IN-MP|Dewas": [76.06, 22.96],
  "IN-MP|Narmadapuram": [77.72, 22.75],
  "IN-MP|Harda": [76.94, 22.34],
  "IN-MP|Sehore": [77.08, 23.2],
  "IN-MP|Shahdol": [81.36, 23.29],
  "IN-MP|Alirajpur": [74.36, 22.31],
  "IN-MP|Anuppur": [81.69, 23.1],
  "IN-MP|Jabalpur": [79.93, 23.18],
  "IN-MP|Mandla": [80.37, 22.6],
  "IN-MP|Narsinghpur": [79.19, 22.95],
  "IN-MP|Rewa": [81.3, 24.53],
  "IN-MP|Ujjain": [75.78, 23.18],
  "IN-MP|Barwani": [74.9, 22.03],
  "IN-MP|Gwalior": [78.18, 26.22],
  "IN-MP|Jhabua": [74.59, 22.77],
  "IN-MP|Khajuraho": [79.92, 24.85],
  "IN-MP|Sagar": [78.72, 23.84],
  "IN-MP|Sheopur": [76.7, 25.67],
  "IN-MP|Shivpuri": [77.66, 25.42],
  "IN-MP|Vidisha": [77.81, 23.52],
  "IN-MP|Petlawad": [74.8, 23.01],
  "IN-MP|Narsinghgarh": [77.09, 23.71],
  "IN-MP|Mandsaur": [75.386, 24.263],
  "IN-MP|Mahindpur": [75.636, 23.515],
  "IN-MP|Mhow": [75.769, 22.559],
  "IN-MP|GUNA": [77.26, 24.5],
  "IN-MP|BADNAWAR": [75.207, 23.023],
  "IN-MP|Bina": [78.185, 24.171],
  "IN-MP|Kanasiya": [76.137, 23.302],
  "IN-MP|NEEMUCH": [75.183, 24.631],
  "IN-MP|Alirapur": [74.36, 22.31], // spelling of Alirajpur
  "IN-MP|Bhicholi Hapsi": [75.93, 22.72],

  // ── Maharashtra ──
  "IN-MH|Dhule": [74.78, 20.9],
  "IN-MH|Nashik": [73.79, 20.0],
  "IN-MH|Nandurbar": [74.24, 21.37],
  "IN-MH|Ahilyanagar": [74.75, 19.09],
  "IN-MH|Latur": [76.57, 18.4],
  "IN-MH|Pune": [73.86, 18.52],
  "IN-MH|Yavatmal": [78.13, 20.39],
  "IN-MH|Sindhudurg": [73.7, 16.13],
  "IN-MH|Mumbai": [72.88, 19.08],
  "IN-MH|Solapur": [75.91, 17.66],
  "IN-MH|Dharashiv": [76.04, 18.19],
  "IN-MH|Satara": [74.0, 17.69],
  "IN-MH|Jalgaon": [75.57, 21.01],
  "IN-MH|Nanded": [77.32, 19.15],
  "IN-MH|Wardha": [78.6, 20.74],
  "IN-MH|Nagpur": [79.09, 21.15],
  "IN-MH|Chhatrapati Sambhajinagar": [75.34, 19.88],
  "IN-MH|Jalna": [75.89, 19.84],
  "IN-MH|Beed": [75.76, 18.99],
  "IN-MH|Parbhani": [76.78, 19.27],
  "IN-MH|Ratnagiri": [73.31, 16.99],
  "IN-MH|Sangamner": [74.21, 19.57],
  "IN-MH|Amravati": [77.75, 20.93],
  "IN-MH|Daund": [74.58, 18.46],
  "IN-MH|Karjat": [73.32, 18.91],
  "IN-MH|Kolhapur": [74.24, 16.7],
  "IN-MH|Navi Mumbai": [73.03, 19.03],
  "IN-MH|Raigad": [73.18, 18.52],
  "IN-MH|Sangli": [74.57, 16.85],
  "IN-MH|Umred": [79.33, 20.85],
  "IN-MH|Katol": [78.59, 21.27],
  "IN-MH|Thane": [72.97, 19.22],
  "IN-MH|Palghar": [72.77, 19.7],
  "IN-MH|Akola": [77.01, 20.71],
  "IN-MH|Buldhana": [76.18, 20.53],
  "IN-MH|Chandrapur": [79.3, 19.95],
  "IN-MH|Lonere": [73.27, 18.16],
  "IN-MH|Molgi": [74.09, 21.65],
  "IN-MH|Ahergaon": [75.285, 17.984],
  "IN-MH|Harangul Khurd": [76.57, 18.4],
  "IN-MH|CHIPLUN": [73.516, 17.525],
  "IN-MH|Panchgani": [73.799, 17.924],
  "IN-MH|MASOLI": [74.175, 16.107],
  "IN-MH|Jaipur": [76.288, 20.683],
  "IN-MH|Ram Nagar": [76.63, 20.602],
  "IN-MH|Varkhunti": [73.25, 19.45],
  // NOTE: Sirmour copies Yavatmal's point — verify what place this really is.
  "IN-MH|Sirmour": [78.13, 20.39],
  "IN-MH|Padwar": [79.0, 20.9],
  "IN-MH|Wardna": [78.6, 20.74],
  "IN-MH|RAHATA": [74.48, 19.717],
  "IN-MH|Bhimandi": [73.06, 19.3],
  "IN-MH|Gondia": [80.19, 21.46],
  "IN-MH|Sinnar": [74.0, 19.85],
  "IN-MH|Niphad": [74.11, 20.08],
  "IN-MH|Hingoli": [77.15, 19.72],
  "IN-MH|Kardehalli": [75.86, 17.78],
  "IN-MH|Gaudgaon": [76.18, 17.38], // Akkalkot taluka, assumed
  "IN-MH|Solarpur": [75.91, 17.66], // typo of Solapur
  "IN-MH|Ahmadnagar": [74.75, 19.09], // old name of Ahilyanagar

  // ── Manipur ──
  "IN-MN|Imphal": [93.94, 24.82],
  "IN-MN|Thoubal": [94.0, 24.64],

  // ── Meghalaya ──
  "IN-ML|West Jaintia Hills": [92.2, 25.45],
  "IN-ML|Shillong": [91.88, 25.58],
  "IN-ML|East Khasi": [91.88, 25.45],
  "IN-ML|Ribhoi": [91.88, 25.9],

  // ── Nagaland ──
  "IN-NL|Kohima": [94.11, 25.67],

  // ── Odisha ──
  "IN-OD|Gajapati": [84.11, 18.78],
  "IN-OD|Cuttack": [85.88, 20.46],
  "IN-OD|Balangir": [83.49, 20.71],
  "IN-OD|Kandhamal": [84.23, 20.48],
  "IN-OD|Malkangiri": [81.89, 18.35],
  "IN-OD|Sundargarh": [84.03, 22.12],
  "IN-OD|Dhenkanal": [85.6, 20.66],
  "IN-OD|Keonjhar": [85.58, 21.63],
  "IN-OD|Koraput": [82.71, 18.81],
  "IN-OD|Puri": [85.83, 19.81],
  "IN-OD|Bhubaneswar": [85.82, 20.3],
  "IN-OD|Salipur": [86.08, 20.57],
  "IN-OD|Ganjam": [84.99, 19.35],
  "IN-OD|Rayagada": [83.42, 19.17],
  "IN-OD|Mayurbhanj": [86.73, 21.93],
  "IN-OD|Angul": [85.1, 20.84],
  "IN-OD|Sambalpur": [83.97, 21.47],
  "IN-OD|Banara": [85.9, 20.5],
  "IN-OD|Thakurmunda": [86.105, 21.569],
  "IN-OD|Kankadahada": [85.6, 21.06],
  "IN-OD|Adapada": [84.645, 19.453],
  "IN-OD|Chendipada": [84.87, 21.07],

  // ── Punjab ──
  "IN-PB|Abohar": [74.2, 30.14],
  "IN-PB|Chandigarh": [76.72, 30.7],
  "IN-PB|Tarn Taran": [74.93, 31.45],
  "IN-PB|Ludhiana": [75.86, 30.9],
  "IN-PB|KRISHNA NAGAR": [74.895, 31.633],

  // ── Puducherry ──
  "IN-PY|Puducherry": [79.81, 11.94],
  "IN-PY|Pondicherry": [79.81, 11.94],

  // ── Rajasthan ──
  "IN-RJ|Kota": [75.84, 25.21],
  "IN-RJ|Jaipur": [75.79, 26.91],
  "IN-RJ|Barmer": [71.39, 25.75],
  "IN-RJ|Bundi": [75.64, 25.44],
  "IN-RJ|Udaipur": [73.71, 24.58],
  "IN-RJ|Alwar": [76.61, 27.55],
  "IN-RJ|Bhilwara": [74.63, 25.35],
  "IN-RJ|Bikaner": [73.32, 28.02],
  "IN-RJ|Jhunjhunu": [75.4, 28.13],
  "IN-RJ|Jodhpur": [73.02, 26.24],
  "IN-RJ|Sikar": [75.14, 27.61],
  "IN-RJ|Sirohi": [72.86, 24.88],
  "IN-RJ|Sri Ganganagar": [73.88, 29.92],
  "IN-RJ|Newai": [75.9, 26.39],
  "IN-RJ|Bharatpur": [77.292, 27.025],
  "IN-RJ|Raipur": [74.161, 25.401],
  "IN-RJ|Kishangarh": [74.861, 26.589],
  "IN-RJ|Chittorgarh": [74.63, 24.88],
  "IN-RJ|Bhilwada": [74.63, 25.35], // spelling of Bhilwara

  // ── Tamil Nadu ──
  "IN-TN|Nilgiris": [76.7, 11.41],
  "IN-TN|Chennai": [80.27, 13.08],
  "IN-TN|Dindigul": [77.98, 10.37],
  "IN-TN|Virudhunagar": [77.96, 9.58],
  "IN-TN|Coimbatore": [76.96, 11.02],
  "IN-TN|Nagapattinam": [79.84, 10.77],
  "IN-TN|Ramanathapuram": [78.83, 9.37],
  "IN-TN|Thiruvarur": [79.64, 10.77],
  "IN-TN|Thoothukudi": [78.13, 8.76],
  "IN-TN|Natham": [78.22, 10.22],
  "IN-TN|Madurai": [78.12, 9.93],
  "IN-TN|Krishnagiri": [78.009, 12.515],
  "IN-TN|VILLUPURAM": [79.495, 11.94],
  "IN-TN|Chengam Road": [79.054, 12.217],
  "IN-TN|Natteri": [79.499, 12.825],
  "IN-TN|Coonoor": [76.8, 11.35],
  // NOTE: "Tripura" in Tamil Nadu is probably Tiruppur — verify the real name.
  "IN-TN|Tripura": [78.5, 11.5],

  // ── Telangana ──
  "IN-TS|Nizamabad": [78.09, 18.67],
  "IN-TS|Hyderabad": [78.49, 17.39],
  "IN-TS|Yadadri Bhongir": [78.89, 17.51],
  "IN-TS|Nalgonda": [79.27, 17.05],
  "IN-TS|Sangareddy": [78.09, 17.63],
  "IN-TS|Bhadradri Kothagudem": [80.62, 17.55],
  "IN-TS|Adilabad": [78.53, 19.67],
  "IN-TS|Hanamkonda": [79.56, 17.99],
  "IN-TS|Jagtial": [78.91, 18.79],
  "IN-TS|Mahabubnagar": [77.98, 16.74],
  "IN-TS|Nagarkurnool": [78.32, 16.49],
  "IN-TS|Ranga Reddy": [78.35, 17.25],
  "IN-TS|Suryapet": [79.62, 17.14],
  "IN-TS|Zahirabad": [77.61, 17.68],
  "IN-TS|Warangal": [79.59, 17.97],
  "IN-TS|Karimnagar": [79.13, 18.44],
  "IN-TS|Kumuram Bheem": [79.422, 19.334],
  "IN-TS|Shahpur": [78.17, 18.896],
  "IN-TS|Medchal": [78.48, 17.63],
  "IN-TS|Vikarabad": [77.9, 17.34],

  // ── Tripura ──
  "IN-TR|Amarpur": [91.65, 23.53],
  "IN-TR|Dhalai": [91.9, 23.9],
  "IN-TR|Khumulwng": [91.43, 23.84],

  // ── Uttar Pradesh ──
  "IN-UP|Varanasi": [82.99, 25.32],
  "IN-UP|Hardoi": [80.13, 27.42],
  "IN-UP|Prayagraj": [81.85, 25.44],
  "IN-UP|Ghazipur": [83.58, 25.58],
  "IN-UP|Lucknow": [80.95, 26.85],
  "IN-UP|Unnao": [80.49, 26.55],
  "IN-UP|Kanpur": [80.33, 26.45],
  "IN-UP|Mainpuri": [79.03, 27.23],
  "IN-UP|Mirzapur": [82.57, 25.15],
  "IN-UP|Moradabad": [78.78, 28.84],
  "IN-UP|Noida": [77.39, 28.54],
  "IN-UP|Agra": [78.01, 27.18],
  "IN-UP|Aligarh": [78.09, 27.9],
  "IN-UP|Auraiya": [79.51, 26.47],
  "IN-UP|Azamgarh": [83.19, 26.07],
  "IN-UP|Balrampur": [82.18, 27.43],
  "IN-UP|Badaun": [79.12, 28.03],
  "IN-UP|Gonda": [81.96, 27.13],
  "IN-UP|Gorakhpur": [83.37, 26.76],
  "IN-UP|Hamirpur": [80.15, 25.95],
  "IN-UP|Jhansi": [78.58, 25.45],
  "IN-UP|Kaushambi": [81.38, 25.53],
  "IN-UP|Mathura": [77.67, 27.49],
  "IN-UP|Mahoba": [79.87, 25.29],
  "IN-UP|Sitapur": [80.68, 27.57],
  "IN-UP|Sonbhadra": [83.07, 24.69],
  "IN-UP|Fatehpur": [80.81, 25.93],
  "IN-UP|Saharanpur": [77.55, 29.97],
  "IN-UP|Bulandshahr": [77.86, 28.41],
  "IN-UP|Ghosi": [83.52, 26.05],
  "IN-UP|Sumerpur": [80.19, 25.88],
  "IN-UP|Subhash Nagar": [82.149, 26.776],
  "IN-UP|Rajipur": [79.58, 27.39],
  "IN-UP|Sukrauli": [82.36, 26.856],
  "IN-UP|Fatehabad": [78.207, 27.028],
  "IN-UP|Mathurapura": [77.67, 27.49],
  "IN-UP|Mehnazpur": [80.5, 26.5],
  "IN-UP|Gangapur": [82.874, 25.293],
  "IN-UP|Sumerpur, Hamirpur": [80.16, 25.826],
  "IN-UP|Bishambhara": [77.537, 27.815],

  // ── Uttarakhand ──
  "IN-UK|Dehradun": [78.03, 30.32],
  "IN-UK|Pauri Garhwal": [78.78, 30.15],
  "IN-UK|Haridwar": [78.16, 29.95],
  "IN-UK|Pithoragarh": [80.22, 29.58],
  "IN-UK|Tehri Garhwal": [78.48, 30.38],
  "IN-UK|Almora": [79.67, 29.6],
  "IN-UK|Champawat": [80.09, 29.33],
  "IN-UK|Nainital": [79.46, 29.38],
  "IN-UK|Rudraprayag": [79.0, 30.28],
  "IN-UK|Rudrapur": [79.4, 28.98],
  "IN-UK|Sharanpur": [78.05, 30.3],
  "IN-UK|GANDHIGRAM": [78.08, 30.36],
  "IN-UK|SRINAGAR GARHWAL": [78.79, 30.223],
  "IN-UK|Mandi": [78.064, 30.572],

  // ── West Bengal ──
  "IN-WB|Kolkata": [88.36, 22.57],
  "IN-WB|Nadia": [88.5, 23.47],
  "IN-WB|Darjeeling": [88.26, 27.04],
  "IN-WB|Purba Bardhaman": [87.86, 23.25],
  "IN-WB|Nabadwip": [88.37, 23.41],
  "IN-WB|Siliguri": [88.431, 26.716],
  "IN-WB|Jagannathpur": [88.262, 22.477],
  "IN-WB|Malda": [88.14, 25.01],
  "IN-WB|Murshidabad": [88.27, 24.18],
};

/**
 * Current ISO 3166-2 codes -> the codes used as keys above. Lets the lookup
 * work whether the map data says IN-TG or IN-TS, IN-CT or IN-CG, IN-UT or IN-UK.
 */
const STATE_CODE_ALIASES: Record<string, string> = {
  "IN-TG": "IN-TS",
  "IN-CT": "IN-CG",
  "IN-UT": "IN-UK",
};

const canonicalState = (code: string): string => STATE_CODE_ALIASES[code] ?? code;

/** Spelling-insensitive index, built once at module load. */
const INDEX = new Map<string, [number, number]>();
for (const [key, coords] of Object.entries(RAW_COORDS)) {
  const [stateCode, name] = key.split("|");
  INDEX.set(districtKey(stateCode, name), coords);
}

/**
 * Resolve a district to coordinates, trying each raw spelling that was folded
 * into it. Returns null when the place has no entry yet.
 */
export function lookupDistrictCoords(
  stateCode: string,
  names: string[]
): [number, number] | null {
  const code = canonicalState(stateCode);
  for (const name of names) {
    const hit = INDEX.get(districtKey(code, name));
    if (hit) return hit;
  }
  return null;
}

export const MAPPED_DISTRICT_COUNT = INDEX.size;

// .

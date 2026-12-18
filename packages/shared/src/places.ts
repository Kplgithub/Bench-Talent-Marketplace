/**
 * Cities and states that get their own "Hire developers in <place>" pages.
 * A company's free-text location ("Pune, Maharashtra") is matched to a city by name or alias,
 * so developers count towards the city of the company that employs them.
 * The short notes give every page copy of its own; live numbers come from the database.
 */

export interface State {
  slug: string;
  name: string;
  /** Other spellings people type in a location. */
  aliases?: string[];
  note: string;
}

export interface City {
  slug: string;
  name: string;
  /** Slug of the state. Delhi and Chandigarh are union territories and have no state page. */
  state: string | null;
  aliases: string[];
  /** Well known IT parks and business areas. */
  areas: string[];
  note: string;
  /** Kinds of projects developers from here often come from. */
  work: string[];
}

export const STATES: State[] = [
  { slug: 'maharashtra', name: 'Maharashtra', note: 'Maharashtra has two of the country\'s biggest technology centres, Pune and Mumbai, plus growing IT bases in Nagpur and Nashik. Companies here cover everything from banking and media platforms to automotive and product engineering.' },
  { slug: 'karnataka', name: 'Karnataka', note: 'Karnataka is led by Bengaluru, the largest technology hub in India, with Mysuru and Mangaluru adding services and engineering teams. The bench pool is deep in cloud, data, full stack and mobile skills.' },
  { slug: 'telangana', name: 'Telangana', note: 'Telangana\'s IT sector is centred on Hyderabad, where HITEC City and the Financial District host large services firms and global capability centres with strong Java, .NET, cloud and data teams.' },
  { slug: 'tamil-nadu', name: 'Tamil Nadu', aliases: ['TN'], note: 'Tamil Nadu combines Chennai\'s IT corridor with a fast-growing base in Coimbatore. Developers here bring long experience in banking, insurance, testing and enterprise software.' },
  { slug: 'haryana', name: 'Haryana', note: 'Haryana\'s technology work is concentrated in Gurugram, one of the main business centres of the NCR region, with consulting firms, product teams and global capability centres.' },
  { slug: 'uttar-pradesh', name: 'Uttar Pradesh', aliases: ['UP'], note: 'Uttar Pradesh is home to Noida and Greater Noida, among the densest IT clusters in North India, with Lucknow adding a growing pool of web, mobile and government technology developers.' },
  { slug: 'gujarat', name: 'Gujarat', note: 'Gujarat has many web and mobile development firms in Ahmedabad, Surat, Rajkot and Vadodara, plus fintech and banking technology teams in Gandhinagar\'s GIFT City. Many serve clients in the US, UK and Australia.' },
  { slug: 'west-bengal', name: 'West Bengal', note: 'West Bengal\'s IT activity is centred on Kolkata\'s Salt Lake Sector V and New Town, with established services companies and a growing startup scene.' },
  { slug: 'rajasthan', name: 'Rajasthan', note: 'Rajasthan\'s IT sector is led by Jaipur, with services firms around Mahindra World City and Sitapura and many web and app agencies building e-commerce and travel software.' },
  { slug: 'madhya-pradesh', name: 'Madhya Pradesh', aliases: ['MP'], note: 'Madhya Pradesh has a fast-growing IT base in Indore, around Crystal IT Park and the Super Corridor, and a smaller set of app and services firms in Bhopal.' },
  { slug: 'kerala', name: 'Kerala', note: 'Kerala has two large IT parks, Technopark in Thiruvananthapuram and Infopark in Kochi, with services firms and product teams working on enterprise, healthcare and travel software.' },
  { slug: 'punjab', name: 'Punjab', note: 'Punjab\'s IT companies are concentrated in Mohali, part of the Tricity region with Chandigarh, and cover web, mobile, PHP, .NET and testing work.' },
  { slug: 'odisha', name: 'Odisha', note: 'Odisha\'s technology sector is centred on Bhubaneswar\'s Infocity, with large services companies and smaller development firms working on enterprise, SAP and government projects.' },
  { slug: 'andhra-pradesh', name: 'Andhra Pradesh', aliases: ['AP'], note: 'Andhra Pradesh\'s IT work is led by Visakhapatnam, where the Rushikonda and Madhurawada IT parks host services firms and startups.' },
  { slug: 'uttarakhand', name: 'Uttarakhand', note: 'Uttarakhand\'s IT companies are mostly in Dehradun, where many developers also work remotely for teams across India and abroad.' },
];

export const CITIES: City[] = [
  { slug: 'bengaluru', name: 'Bengaluru', state: 'karnataka', aliases: ['Bangalore'], areas: ['Whitefield', 'Electronic City', 'Outer Ring Road', 'Manyata Tech Park', 'Koramangala'], note: 'Bengaluru is India\'s largest technology hub, home to thousands of IT services firms, product companies and global capability centres. Many developers here have worked with global clients across time zones.', work: ['SaaS and product engineering', 'Cloud and data platforms', 'Consumer mobile apps'] },
  { slug: 'hyderabad', name: 'Hyderabad', state: 'telangana', aliases: ['Secunderabad', 'Cyberabad'], areas: ['HITEC City', 'Gachibowli', 'Madhapur', 'Financial District', 'Kondapur'], note: 'Hyderabad grew around HITEC City into one of the country\'s biggest IT and engineering centres. Developers here often come from large services firms and global capability centres.', work: ['Enterprise Java and .NET systems', 'Cloud migrations', 'Healthcare and pharma software'] },
  { slug: 'pune', name: 'Pune', state: 'maharashtra', aliases: ['Pimpri', 'Chinchwad'], areas: ['Hinjewadi', 'Kharadi', 'Magarpatta', 'Baner', 'Viman Nagar'], note: 'Pune combines large IT parks with a strong engineering and automotive base. Its developers often work on enterprise, embedded and product engineering projects for clients in Europe and the US.', work: ['Enterprise Java and .NET', 'Automotive and embedded software', 'Product engineering for global clients'] },
  { slug: 'chennai', name: 'Chennai', state: 'tamil-nadu', aliases: ['Madras'], areas: ['Old Mahabalipuram Road (IT Corridor)', 'Sholinganallur', 'Guindy', 'Tidel Park', 'Siruseri'], note: 'Chennai\'s IT corridor along Old Mahabalipuram Road hosts many of the country\'s largest services companies. Developers here bring long experience in banking, insurance and enterprise software.', work: ['Banking and insurance platforms', 'Testing and quality assurance', 'SAP and ERP programmes'] },
  { slug: 'mumbai', name: 'Mumbai', state: 'maharashtra', aliases: ['Navi Mumbai', 'Bombay', 'Thane'], areas: ['Powai', 'Andheri', 'Bandra Kurla Complex', 'Navi Mumbai', 'Thane'], note: 'Mumbai is the country\'s financial centre, so many developers here have built banking, trading, insurance and media platforms. Navi Mumbai and Thane add large IT parks with services and fintech teams.', work: ['Banking, trading and fintech', 'Media and entertainment platforms', 'Insurance and enterprise systems'] },
  { slug: 'delhi', name: 'Delhi', state: null, aliases: ['New Delhi'], areas: ['Okhla', 'Nehru Place', 'Connaught Place', 'Saket'], note: 'Delhi sits at the centre of the NCR technology region, with many mid-sized IT firms, digital agencies and startups. Developers here often work on e-commerce, edtech, media and government projects.', work: ['E-commerce and marketplaces', 'Edtech and media', 'Government technology'] },
  { slug: 'gurugram', name: 'Gurugram', state: 'haryana', aliases: ['Gurgaon'], areas: ['Cyber City', 'Golf Course Road', 'Sohna Road', 'Udyog Vihar'], note: 'Gurugram hosts large IT, consulting and global capability centres around Cyber City. Its developers are common on product, fintech, travel and enterprise projects for global clients.', work: ['Fintech and payments', 'Travel and hospitality technology', 'Enterprise platforms'] },
  { slug: 'noida', name: 'Noida', state: 'uttar-pradesh', aliases: ['Greater Noida'], areas: ['Sector 62', 'Sector 63', 'Sector 125', 'Sector 132', 'Greater Noida'], note: 'Noida has one of the densest concentrations of IT services and product firms in North India. Its developers work across web, mobile, testing and enterprise application projects.', work: ['Web and mobile apps', 'Testing and automation', 'Enterprise applications'] },
  { slug: 'kolkata', name: 'Kolkata', state: 'west-bengal', aliases: ['Calcutta', 'Salt Lake', 'New Town'], areas: ['Salt Lake Sector V', 'New Town', 'Rajarhat'], note: 'Kolkata\'s IT work centres on Salt Lake Sector V and New Town, with established services companies and growing startups. Developers here have solid experience in enterprise apps, testing and support.', work: ['Enterprise applications', 'Testing and support', 'Web development'] },
  { slug: 'ahmedabad', name: 'Ahmedabad', state: 'gujarat', aliases: ['Amdavad'], areas: ['SG Highway', 'Prahlad Nagar', 'Bodakdev', 'Sindhu Bhavan Road'], note: 'Ahmedabad has a fast-growing base of web and mobile development firms, many serving clients in the US, UK and Australia.', work: ['PHP, Laravel and Node.js web apps', 'React and Flutter apps', 'E-commerce builds'] },
  { slug: 'jaipur', name: 'Jaipur', state: 'rajasthan', aliases: [], areas: ['Mahindra World City', 'Sitapura', 'Malviya Nagar', 'Vaishali Nagar'], note: 'Jaipur has a steady IT services sector around Mahindra World City and Sitapura, plus many web and app agencies.', work: ['E-commerce and travel portals', 'Custom web applications', 'Mobile apps'] },
  { slug: 'indore', name: 'Indore', state: 'madhya-pradesh', aliases: [], areas: ['Crystal IT Park', 'Super Corridor', 'Vijay Nagar'], note: 'Indore\'s IT sector has grown quickly around Crystal IT Park and the Super Corridor, with many companies building web, mobile and enterprise software for overseas clients.', work: ['Web and mobile apps for overseas clients', 'Enterprise software', 'Testing and automation'] },
  { slug: 'chandigarh', name: 'Chandigarh', state: null, aliases: ['Panchkula'], areas: ['Chandigarh IT Park', 'Industrial Area'], note: 'Chandigarh\'s technology park anchors the Tricity IT region with Mohali and Panchkula. Developers here work on web, mobile and enterprise support projects.', work: ['Web and mobile apps', 'Enterprise support', 'Digital commerce'] },
  { slug: 'mohali', name: 'Mohali', state: 'punjab', aliases: ['SAS Nagar'], areas: ['Sector 82 IT City', 'Phase 8 Industrial Area', 'Quark City'], note: 'Mohali is the largest IT base in Punjab, home to many mid-sized services companies working for clients abroad.', work: ['PHP and .NET web apps', 'Mobile apps', 'Testing'] },
  { slug: 'kochi', name: 'Kochi', state: 'kerala', aliases: ['Cochin', 'Kakkanad', 'Ernakulam'], areas: ['Infopark Kakkanad', 'SmartCity Kochi'], note: 'Kochi\'s Infopark and SmartCity house a mix of services firms and product teams.', work: ['Enterprise applications', 'Healthcare software', 'Mobile development'] },
  { slug: 'thiruvananthapuram', name: 'Thiruvananthapuram', state: 'kerala', aliases: ['Trivandrum'], areas: ['Technopark', 'Technocity'], note: 'Thiruvananthapuram\'s Technopark is one of India\'s oldest and largest IT parks. Developers here often bring long tenures on enterprise, banking and travel technology projects.', work: ['Travel technology', 'Banking software', 'Enterprise systems'] },
  { slug: 'coimbatore', name: 'Coimbatore', state: 'tamil-nadu', aliases: ['Kovai'], areas: ['Tidel Park Coimbatore', 'Saravanampatti', 'Peelamedu'], note: 'Coimbatore has a growing IT sector with services firms and product teams around Saravanampatti and Tidel Park.', work: ['SaaS products', 'Web and mobile apps', 'Testing'] },
  { slug: 'bhubaneswar', name: 'Bhubaneswar', state: 'odisha', aliases: [], areas: ['Infocity', 'Chandaka Industrial Estate', 'Patia'], note: 'Bhubaneswar\'s Infocity hosts large services companies and many smaller development firms.', work: ['Enterprise applications', 'SAP and ERP', 'Government technology'] },
  { slug: 'nagpur', name: 'Nagpur', state: 'maharashtra', aliases: [], areas: ['MIHAN SEZ', 'IT Park Gayatri Nagar'], note: 'Nagpur\'s MIHAN SEZ and IT Park host services and engineering teams working for domestic and overseas clients.', work: ['Enterprise applications', 'Web development', 'Support and maintenance'] },
  { slug: 'lucknow', name: 'Lucknow', state: 'uttar-pradesh', aliases: [], areas: ['Gomti Nagar', 'Hazratganj'], note: 'Lucknow has a growing pool of developers, with many professionals returning from larger metros to work for local and remote teams.', work: ['Web and mobile apps', 'Government technology', 'Testing'] },
  { slug: 'surat', name: 'Surat', state: 'gujarat', aliases: [], areas: ['Vesu', 'Adajan', 'Athwa'], note: 'Surat has a busy community of web and mobile app firms building e-commerce and trade software and outsourced projects for global clients.', work: ['E-commerce', 'Mobile apps', 'Custom business software'] },
  { slug: 'vadodara', name: 'Vadodara', state: 'gujarat', aliases: ['Baroda'], areas: ['Alkapuri', 'Gotri', 'Akota'], note: 'Vadodara has engineering and IT firms serving manufacturing, energy and enterprise clients.', work: ['ERP and manufacturing software', '.NET and Java systems', 'Web applications'] },
  { slug: 'gandhinagar', name: 'Gandhinagar', state: 'gujarat', aliases: ['GIFT City'], areas: ['GIFT City', 'Infocity'], note: 'Gandhinagar is home to GIFT City and Infocity, with fintech, banking technology and services teams.', work: ['Banking and fintech', 'Enterprise systems', 'Government technology'] },
  { slug: 'mysuru', name: 'Mysuru', state: 'karnataka', aliases: ['Mysore'], areas: ['Hebbal Industrial Area', 'Hootagalli'], note: 'Mysuru hosts large development campuses and a growing number of smaller IT firms, often working as an extension of Bengaluru teams.', work: ['Enterprise applications', 'Testing', 'Web development'] },
  { slug: 'mangaluru', name: 'Mangaluru', state: 'karnataka', aliases: ['Mangalore'], areas: [], note: 'Mangaluru has a strong engineering education base and services firms building web, mobile and enterprise software.', work: ['Web and mobile apps', 'Enterprise software', 'Testing'] },
  { slug: 'visakhapatnam', name: 'Visakhapatnam', state: 'andhra-pradesh', aliases: ['Vizag'], areas: ['Rushikonda IT Park', 'Madhurawada'], note: 'Visakhapatnam\'s IT parks at Rushikonda and Madhurawada host services firms and startups.', work: ['Web and mobile apps', 'Enterprise projects', 'Testing'] },
  { slug: 'bhopal', name: 'Bhopal', state: 'madhya-pradesh', aliases: [], areas: [], note: 'Bhopal has a growing set of IT services and app development firms.', work: ['Web and mobile apps', 'Government technology', 'Custom software'] },
  { slug: 'dehradun', name: 'Dehradun', state: 'uttarakhand', aliases: [], areas: ['IT Park Sahastradhara Road'], note: 'Dehradun\'s IT Park on Sahastradhara Road hosts services firms and startups.', work: ['Web development', 'Mobile apps', 'Remote product work'] },
  { slug: 'nashik', name: 'Nashik', state: 'maharashtra', aliases: [], areas: [], note: 'Nashik has a small but growing IT services sector alongside its manufacturing base.', work: ['ERP and manufacturing software', 'Web development', 'Mobile apps'] },
  { slug: 'rajkot', name: 'Rajkot', state: 'gujarat', aliases: [], areas: [], note: 'Rajkot has many small and mid-sized web and mobile development firms that serve overseas clients.', work: ['PHP and Laravel', 'Flutter apps', 'React front ends'] },
];

const CITY_BY_SLUG = new Map(CITIES.map((c) => [c.slug, c]));
const STATE_BY_SLUG = new Map(STATES.map((s) => [s.slug, s]));

export const cityBySlug = (slug: string) => CITY_BY_SLUG.get(slug) ?? null;
export const stateBySlug = (slug: string) => STATE_BY_SLUG.get(slug) ?? null;
export const citiesInState = (state: string) => CITIES.filter((c) => c.state === state);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (names: string[]) => new RegExp(`(^|[^a-z])(${names.map((n) => escape(n.toLowerCase())).join('|')})([^a-z]|$)`, 'i');
const CITY_RES = CITIES.map((c) => ({ c, re: wordRe([c.name, ...c.aliases]) }));
const STATE_RES = STATES.map((s) => ({ s, re: wordRe([s.name, ...(s.aliases ?? [])]) }));

/** City of a free-text company location, e.g. "Hinjewadi, Pune" -> Pune. The earliest mention wins. */
export function cityOfLocation(location: string | null | undefined): City | null {
  if (!location) return null;
  let best: { c: City; at: number } | null = null;
  for (const { c, re } of CITY_RES) {
    const m = re.exec(location);
    if (m && (!best || m.index < best.at)) best = { c, at: m.index };
  }
  return best?.c ?? null;
}

/** State of a free-text location: the matched city's state, otherwise a state named in the text. */
export function stateOfLocation(location: string | null | undefined): State | null {
  if (!location) return null;
  const city = cityOfLocation(location);
  if (city) return city.state ? STATE_BY_SLUG.get(city.state) ?? null : null;
  for (const { s, re } of STATE_RES) if (re.test(location)) return s;
  return null;
}

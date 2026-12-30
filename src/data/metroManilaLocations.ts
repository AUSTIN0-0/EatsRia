export const deliveryCities = [
  "Pateros", "Taguig", "Pasig", "Makati", "Mandaluyong", "Pasay",
  "Parañaque", "Manila", "Quezon City", "San Juan", "Marikina",
  "Caloocan", "Malabon", "Valenzuela", "Las Piñas", "Muntinlupa",
] as const

export const barangaysByCity: Record<string, string[]> = {
  Pateros: ["Aguho", "Martires Delia", "Poblacion", "San Pedro", "San Roque", "Santa Ana", "Santo Rosario-Kanluran", "Santo Rosario-Silangan", "Tabacalera", "Tandang Sora"],
  Taguig: ["Bagumbayan", "Bambang", "Calzada", "Central Bicutan", "Central Signal Village", "Fort Bonifacio", "Hagonoy", "Ibayo-Tipas", "Katuparan", "Lower Bicutan", "Maharlika Village", "New Lower Bicutan", "North Daang Hari", "North Signal Village", "Palingon", "Pinagsama", "San Miguel", "Santa Ana", "South Daang Hari", "South Signal Village", "Tuktukan", "Upper Bicutan", "Ususan", "Wawa", "Western Bicutan"],
  Pasig: ["Bagong Ilog", "Dela Paz", "Kapitolyo", "Manggahan", "Maybunga", "Oranbo", "Pinagbuhatan", "Pineda", "Rosario", "San Antonio", "San Joaquin", "Santolan", "Santa Lucia", "Ugong"],
  Makati: ["Bangkal", "Bel-Air", "Carmona", "Olympia", "Palanan", "Pio del Pilar", "Poblacion", "San Antonio", "San Isidro", "San Lorenzo", "Santa Cruz", "Tejeros", "Urdaneta", "Valenzuela"],
  Mandaluyong: ["Barangka Drive", "Barangka Ibaba", "Barangka Ilaya", "Buayang Bato", "Burol", "Hagdang Bato Libis", "Hulo", "Mauway", "Plainview", "Pleasant Hills", "San Jose", "Wack-Wack"],
  Pasay: ["Barangay 1", "Barangay 2", "Barangay 3", "Barangay 4", "Barangay 5", "Barangay 6", "Barangay 7", "Barangay 8", "Barangay 9", "Barangay 10", "Maricaban", "Malibay", "San Roque", "Santa Clara", "Santo Niño", "Sunvalley", "Tramo", "Villamor"],
  "Parañaque": ["Baclaran", "BF Homes", "Don Bosco", "La Huerta", "Merville", "Moonwalk", "San Antonio", "San Dionisio", "San Isidro", "San Martin de Porres", "Santo Niño", "Sun Valley", "Tambo", "Vitalez"],
  Manila: ["Binondo", "Ermita", "Intramuros", "Malate", "Paco", "Pandacan", "Port Area", "Quiapo", "Sampaloc", "San Andres", "San Miguel", "San Nicolas", "Santa Ana", "Santa Cruz", "Tondo"],
  "Quezon City": ["Alicia", "Bagong Pag-asa", "Batasan Hills", "Commonwealth", "Cubao", "Diliman", "Fairview", "Holy Spirit", "Kamuning", "Matandang Balara", "Project 6", "Project 8", "San Bartolome", "Sikatuna Village", "Tandang Sora", "Talipapa", "UP Campus", "UP Village"],
  "San Juan": ["Balong-Bato", "Batis", "Ermitano", "Greenhills", "Halo-halo", "Kabayanan", "Little Baguio", "Maytunas", "Pasadeña", "Pedro Cruz", "Progreso", "Rivera", "Salapan", "San Perfecto", "Santa Lucia", "West Crame"],
  Marikina: ["Concepcion Uno", "Concepcion Dos", "Fortune", "Industrial Valley", "Malanday", "Marikina Heights", "Nangka", "Parang", "San Roque", "Santa Elena", "Santo Niño", "Tañong", "Tumana"],
  Caloocan: ["Bagong Barrio", "Bagong Silang", "Camarin", "Deparo", "Kaunlaran", "Maypajo", "Sangandaan", "Tala", "Monumento", "Grace Park", "Bagumbong", "Amparo"],
  Malabon: ["Acacia", "Concepcion", "Dampalit", "Flores", "Hulong Duhat", "Muzon", "Panghulo", "Potrero", "San Agustin", "Santolan", "Tonsuya", "Tinajeros"],
  Valenzuela: ["Arkong Bato", "Bagbaguin", "Bignay", "Canumay East", "Canumay West", "Dalandanan", "Gen. T. de Leon", "Karuhatan", "Mabolo", "Malinta", "Mapulang Lupa", "Marulas", "Maysan", "Parada", "Paso de Blas", "Poblacion", "Pulo", "Punturin", "Tagalag", "Ugong"],
  "Las Piñas": ["Almanza Uno", "Almanza Dos", "BF International", "Daniel Fajardo", "Elias Aldana", "Ilaya", "Manuyo Uno", "Manuyo Dos", "Pamplona Uno", "Pamplona Dos", "Pulanglupa Uno", "Pulanglupa Dos", "Talon Uno", "Talon Dos", "Talon Tres", "Talon Kuatro", "Talon Cinco", "Zapote"],
  Muntinlupa: ["Alabang", "Ayala Alabang", "Bayanan", "Buli", "Cupang", "Poblacion", "Putatan", "Sucat", "Tunasan"],
}

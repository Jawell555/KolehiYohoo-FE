// Local landmark transfer points snapped when boarding nearby main roads
export const TRANSFER_POINTS = [
  {
    id: 'nh1-atoys',
    name: "National Highway 1, in front of Atoy's",
    lat: 14.33277,
    lng: 121.08291,
    maxStartMeters: 10000,
    maxSchoolMeters: 12000,
    note: "Tricycles take passengers to the tricycle terminal on National Highway 1 near Atoy's, where jeepneys pass. Confirm the jeepney line and fare with the driver or locals.",
  },
]

// Greater Manila, CALABARZON, and Bulacan transit interchanges for inter-city routing
export const TRANSIT_HUBS = [
  // Batangas & Laguna
  { id: 'batangas', name: 'Batangas Grand Terminal', lat: 13.7899, lng: 121.0624, region: 'south' },
  { id: 'lipa', name: 'Lipa City Grand Terminal (Batangas)', lat: 13.9411, lng: 121.1631, region: 'south' },
  { id: 'losbanos', name: 'Olivarez Plaza, Los Baños (UPLB)', lat: 14.1796, lng: 121.2393, region: 'south' },
  { id: 'calamba', name: 'Calamba Crossing Terminal', lat: 14.2054, lng: 121.1558, region: 'south' },
  { id: 'cabuyao', name: 'Cabuyao Centro / National Highway', lat: 14.275, lng: 121.125, region: 'south' },
  { id: 'santarosa', name: 'Balibago Complex, Santa Rosa', lat: 14.2903, lng: 121.0997, region: 'south' },
  { id: 'binan', name: 'Biñan Central / Olivarez Plaza', lat: 14.3347, lng: 121.082, region: 'south' },
  { id: 'carmona', name: 'Carmona Public Market Terminal', lat: 14.3133, lng: 121.0575, region: 'south' },
  { id: 'pacita', name: 'Pacita Complex Bus Terminal, San Pedro', lat: 14.3473, lng: 121.066, region: 'south' },

  // Cavite
  { id: 'dasma', name: 'Dasmariñas Pala-Pala Terminal', lat: 14.3007, lng: 120.9565, region: 'south' },
  { id: 'imus', name: 'Imus / Lumina (Aguinaldo Hwy)', lat: 14.4297, lng: 120.9367, region: 'south' },
  { id: 'bacoor', name: 'Bacoor / St. Dominic (Aguinaldo Hwy)', lat: 14.4586, lng: 120.9585, region: 'south' },

  // South Metro Manila & LRT-1 Cavite Extension
  { id: 'alabang', name: 'Alabang (VTX / South Station)', lat: 14.4168, lng: 121.0457, region: 'ncr-south' },
  { id: 'southmall', name: 'SM Southmall / Alabang–Zapote Rd (Las Piñas)', lat: 14.4333, lng: 121.0106, region: 'ncr-south' },
  { id: 'sucat', name: 'Sucat Interchange (SLEX / Dr. A. Santos)', lat: 14.4546, lng: 121.0493, region: 'ncr-south' },
  { id: 'drsantos', name: 'LRT-1 Dr. Santos Station (Sucat)', lat: 14.4853, lng: 120.9896, region: 'ncr-south' },
  { id: 'pitx', name: 'PITX (LRT-1 / Integrated Terminal)', lat: 14.5083, lng: 120.9913, region: 'ncr-south' },
  { id: 'baclaran', name: 'Baclaran (LRT-1 / Taft Ext)', lat: 14.5342, lng: 120.9984, region: 'ncr-south' },

  // Central Manila & University Belt
  { id: 'taft', name: 'Taft Avenue / Pasay Rotonda (MRT-3 / LRT-1)', lat: 14.5376, lng: 121.0014, region: 'ncr' },
  { id: 'buendia', name: 'Buendia / Gil Puyat (LRT-1 / Bus Terminal)', lat: 14.5525, lng: 120.9973, region: 'ncr' },
  { id: 'vitocruz', name: 'Vito Cruz / Taft Ave (LRT-1 / DLSU)', lat: 14.5634, lng: 120.9947, region: 'ncr' },
  { id: 'unave', name: 'United Nations Ave (LRT-1 / Manila)', lat: 14.5876, lng: 120.9834, region: 'ncr' },
  { id: 'lawton', name: 'Lawton / Central Terminal (LRT-1 / Intramuros)', lat: 14.5928, lng: 120.9816, region: 'ncr' },
  { id: 'quiapo', name: 'Quiapo / Quezon Blvd', lat: 14.5988, lng: 120.9838, region: 'ncr' },
  { id: 'divisoria', name: 'Divisoria / Recto West', lat: 14.6067, lng: 120.9733, region: 'ncr' },
  { id: 'recto', name: 'Recto / Doroteo Jose (LRT-2 / LRT-1)', lat: 14.6035, lng: 120.9834, region: 'ncr' },
  { id: 'espana', name: 'España Blvd / Morayta (UST / FEU)', lat: 14.6088, lng: 120.9896, region: 'ncr' },
  { id: 'pureza', name: 'Pureza / Sta. Mesa (LRT-2 / PUP)', lat: 14.6017, lng: 121.0052, region: 'ncr' },

  // Makati, BGC, Mandaluyong, Pasig & Ortigas
  { id: 'marketmarket', name: 'Market! Market! / C-5 (Taguig)', lat: 14.5493, lng: 121.0563, region: 'ncr' },
  { id: 'oneayala', name: 'One Ayala Terminal (EDSA–Ayala / MRT-3)', lat: 14.5492, lng: 121.0279, region: 'ncr' },
  { id: 'guadalupe', name: 'Guadalupe (MRT-3 / Makati)', lat: 14.5671, lng: 121.0455, region: 'ncr' },
  { id: 'shaw', name: 'Shaw Blvd / Crossing (MRT-3)', lat: 14.5811, lng: 121.0535, region: 'ncr' },
  { id: 'ortigas', name: 'Ortigas / Robinsons Galleria (MRT-3)', lat: 14.5879, lng: 121.0567, region: 'ncr' },
  { id: 'pasig', name: 'Pasig Palengke / Kapasigan', lat: 14.5625, lng: 121.075, region: 'ncr-east' },

  // East Metro Manila & Rizal (LRT-2 East Extension)
  { id: 'cainta', name: 'Cainta Junction (Ortigas Ave Ext)', lat: 14.5863, lng: 121.1161, region: 'east' },
  { id: 'taytay', name: 'Taytay Bayan / Manila East Rd', lat: 14.5586, lng: 121.1361, region: 'east' },
  { id: 'santolan-lrt', name: 'LRT-2 Santolan Station (Marcos Hwy)', lat: 14.6221, lng: 121.0859, region: 'ncr-east' },
  { id: 'marikina-lrt', name: 'LRT-2 Marikina–Pasig Station (Sta. Lucia)', lat: 14.6203, lng: 121.1003, region: 'ncr-east' },
  { id: 'antipolo-lrt', name: 'LRT-2 Antipolo Station (Masinag)', lat: 14.6247, lng: 121.1211, region: 'east' },
  { id: 'marikina', name: 'Marikina Bayan Terminal', lat: 14.6481, lng: 121.1133, region: 'ncr-east' },

  // Quezon City, Katipunan, Commonwealth & Fairview
  { id: 'cubao', name: 'Araneta City Cubao (MRT-3 / LRT-2)', lat: 14.6213, lng: 121.0531, region: 'ncr' },
  { id: 'katipunan-lrt', name: 'LRT-2 Katipunan Station (Aurora Blvd)', lat: 14.6311, lng: 121.073, region: 'ncr' },
  { id: 'katipunan-ateneo', name: 'Katipunan Ave (Ateneo / Miriam)', lat: 14.6394, lng: 121.0748, region: 'ncr' },
  { id: 'quezon-ave', name: 'Quezon Ave / Centris (MRT-3)', lat: 14.6424, lng: 121.0387, region: 'ncr' },
  { id: 'philcoa', name: 'Philcoa / Commonwealth Ave (UP Diliman)', lat: 14.654, lng: 121.0537, region: 'ncr' },
  { id: 'fairview', name: 'SM City Fairview Terminal', lat: 14.7337, lng: 121.0585, region: 'ncr-north' },
  { id: 'novaliches', name: 'Novaliches Bayan Terminal', lat: 14.7211, lng: 121.0394, region: 'ncr-north' },
  { id: 'north-edsa', name: 'SM North EDSA / Trinoma (MRT-3)', lat: 14.6527, lng: 121.0321, region: 'ncr' },

  // North Metro Manila & Bulacan
  { id: 'balintawak', name: 'Balintawak (LRT-1 / NLEX)', lat: 14.6574, lng: 121.0039, region: 'ncr-north' },
  { id: 'monumento', name: 'Monumento (LRT-1 / EDSA Carousel)', lat: 14.6542, lng: 120.9839, region: 'ncr-north' },
  { id: 'valenzuela', name: 'Valenzuela / MacArthur Hwy', lat: 14.7011, lng: 120.983, region: 'north' },
  { id: 'meycauayan', name: 'Meycauayan (MacArthur Hwy / NLEX)', lat: 14.7499, lng: 120.9739, region: 'north' },
  { id: 'bocaue', name: 'Bocaue / NLEX Exit (Bulacan)', lat: 14.8, lng: 120.93, region: 'north' },
  { id: 'malolos', name: 'Malolos Crossing / Robinsons (Bulacan)', lat: 14.8436, lng: 120.8114, region: 'north' },
]

// Bidirectional trunk connections between transit hubs (mode, realistic duration in minutes, service line label)
export const TRANSIT_CORRIDORS = [
  // Batangas & Laguna National Highway / SLEX
  { from: 'batangas', to: 'lipa', mode: 'bus', minutes: 35, line: 'STAR Tollway bus (Batangas–Lipa)' },
  { from: 'batangas', to: 'calamba', mode: 'bus', minutes: 65, line: 'STAR–SLEX provincial bus (Batangas–Calamba)' },
  { from: 'batangas', to: 'alabang', mode: 'bus', minutes: 95, line: 'STAR–SLEX provincial bus (Batangas–Alabang)' },
  { from: 'batangas', to: 'buendia', mode: 'bus', minutes: 120, line: 'SLEX provincial bus (Batangas–LRT Buendia)' },
  { from: 'lipa', to: 'calamba', mode: 'bus', minutes: 40, line: 'STAR–SLEX bus (Lipa–Calamba)' },
  { from: 'lipa', to: 'alabang', mode: 'bus', minutes: 65, line: 'SLEX provincial bus (Lipa–Alabang)' },
  { from: 'lipa', to: 'buendia', mode: 'bus', minutes: 95, line: 'SLEX provincial bus (Lipa–LRT Buendia)' },
  { from: 'losbanos', to: 'calamba', mode: 'jeepney', minutes: 22, line: 'National Highway jeepney (Los Baños–Calamba)' },
  { from: 'losbanos', to: 'buendia', mode: 'bus', minutes: 90, line: 'SLEX provincial bus (Sta. Cruz / Los Baños–LRT Buendia)' },
  { from: 'calamba', to: 'cabuyao', mode: 'jeepney', minutes: 18, line: 'National Highway jeepney (Calamba–Cabuyao)' },
  { from: 'cabuyao', to: 'santarosa', mode: 'jeepney', minutes: 12, line: 'National Highway jeepney (Cabuyao–Balibago)' },
  { from: 'calamba', to: 'santarosa', mode: 'jeepney', minutes: 25, line: 'National Highway jeepney / bus' },
  { from: 'santarosa', to: 'binan', mode: 'jeepney', minutes: 18, line: 'National Highway jeepney' },
  { from: 'binan', to: 'pacita', mode: 'jeepney', minutes: 12, line: 'National Highway jeepney' },
  { from: 'carmona', to: 'binan', mode: 'jeepney', minutes: 18, line: 'Carmona–Biñan jeepney' },
  { from: 'carmona', to: 'alabang', mode: 'bus', minutes: 35, line: 'SLEX bus / UV Express' },
  { from: 'pacita', to: 'alabang', mode: 'jeepney', minutes: 24, line: 'National Highway jeepney (Pacita–Alabang)' },
  { from: 'binan', to: 'alabang', mode: 'jeepney', minutes: 32, line: 'National Highway jeepney (Biñan–Alabang)' },
  { from: 'santarosa', to: 'alabang', mode: 'bus', minutes: 35, line: 'SLEX bus' },
  { from: 'calamba', to: 'alabang', mode: 'bus', minutes: 45, line: 'SLEX provincial bus' },

  // Direct SLEX provincial/city buses into Metro Manila
  { from: 'pacita', to: 'oneayala', mode: 'bus', minutes: 45, line: 'SLEX bus (Pacita–Ayala)' },
  { from: 'pacita', to: 'buendia', mode: 'bus', minutes: 50, line: 'SLEX bus (Pacita–LRT Buendia)' },
  { from: 'binan', to: 'oneayala', mode: 'bus', minutes: 50, line: 'SLEX bus (Biñan–Ayala)' },
  { from: 'binan', to: 'buendia', mode: 'bus', minutes: 55, line: 'SLEX bus (Biñan–LRT Buendia)' },
  { from: 'santarosa', to: 'oneayala', mode: 'bus', minutes: 55, line: 'SLEX bus (Balibago–Ayala)' },
  { from: 'santarosa', to: 'buendia', mode: 'bus', minutes: 60, line: 'SLEX bus (Balibago–LRT Buendia)' },
  { from: 'calamba', to: 'buendia', mode: 'bus', minutes: 70, line: 'SLEX bus (Calamba–LRT Buendia)' },
  { from: 'calamba', to: 'cubao', mode: 'bus', minutes: 85, line: 'SLEX–C-5 provincial bus (Calamba–Cubao)' },
  { from: 'alabang', to: 'sucat', mode: 'jeepney', minutes: 15, line: 'Alabang–Sucat jeepney' },
  { from: 'sucat', to: 'drsantos', mode: 'jeepney', minutes: 22, line: 'Sucat–Baclaran jeepney (Dr. A. Santos Ave)' },
  { from: 'sucat', to: 'oneayala', mode: 'bus', minutes: 26, line: 'SLEX city bus to One Ayala' },
  { from: 'alabang', to: 'southmall', mode: 'jeepney', minutes: 16, line: 'Alabang–Zapote jeepney' },
  { from: 'southmall', to: 'bacoor', mode: 'jeepney', minutes: 20, line: 'Alabang–Zapote / Bacoor jeepney' },
  { from: 'southmall', to: 'pitx', mode: 'bus', minutes: 30, line: 'Alabang–Zapote / PITX bus' },
  { from: 'alabang', to: 'oneayala', mode: 'bus', minutes: 30, line: 'SLEX / P2P bus to One Ayala' },
  { from: 'alabang', to: 'marketmarket', mode: 'bus', minutes: 28, line: 'SLEX–C-5 bus / P2P to Market! Market!' },
  { from: 'alabang', to: 'pitx', mode: 'bus', minutes: 35, line: 'Alabang–PITX bus' },
  { from: 'alabang', to: 'lawton', mode: 'bus', minutes: 52, line: 'Alabang–Lawton bus via SLEX / Taft' },
  { from: 'alabang', to: 'cubao', mode: 'bus', minutes: 58, line: 'C-5 / EDSA city bus (Alabang–Cubao)' },

  // Cavite corridors
  { from: 'dasma', to: 'imus', mode: 'jeepney', minutes: 26, line: 'Aguinaldo Hwy jeepney / bus (Dasma–Imus)' },
  { from: 'imus', to: 'bacoor', mode: 'jeepney', minutes: 14, line: 'Aguinaldo Hwy jeepney / bus (Imus–Bacoor)' },
  { from: 'dasma', to: 'pitx', mode: 'bus', minutes: 55, line: 'Cavite–PITX bus' },
  { from: 'dasma', to: 'alabang', mode: 'bus', minutes: 45, line: 'Daang Hari / Molino UV Express or bus' },
  { from: 'bacoor', to: 'pitx', mode: 'bus', minutes: 20, line: 'CAVITEX / Aguinaldo Hwy bus to PITX' },
  { from: 'bacoor', to: 'drsantos', mode: 'jeepney', minutes: 18, line: 'Bacoor–Sucat / Dr. Santos jeepney' },

  // LRT-1 Full Corridor (Cavite Extension Dr. Santos -> PITX -> Baclaran -> EDSA -> Monumento -> Balintawak)
  { from: 'drsantos', to: 'pitx', mode: 'train', minutes: 7, line: 'LRT-1 (Dr. Santos–PITX)' },
  { from: 'pitx', to: 'baclaran', mode: 'train', minutes: 8, line: 'LRT-1 (PITX–Baclaran)' },
  { from: 'baclaran', to: 'taft', mode: 'train', minutes: 3, line: 'LRT-1 (Baclaran–EDSA)' },
  { from: 'taft', to: 'buendia', mode: 'train', minutes: 6, line: 'LRT-1' },
  { from: 'buendia', to: 'vitocruz', mode: 'train', minutes: 4, line: 'LRT-1' },
  { from: 'vitocruz', to: 'unave', mode: 'train', minutes: 7, line: 'LRT-1' },
  { from: 'unave', to: 'lawton', mode: 'train', minutes: 3, line: 'LRT-1 (UN Ave–Central)' },
  { from: 'lawton', to: 'recto', mode: 'train', minutes: 5, line: 'LRT-1 (Central–Doroteo Jose)' },
  { from: 'recto', to: 'monumento', mode: 'train', minutes: 18, line: 'LRT-1' },
  { from: 'monumento', to: 'balintawak', mode: 'train', minutes: 6, line: 'LRT-1 (Monumento–Balintawak)' },

  // Central Manila / University Belt jeepney & bus links
  { from: 'pitx', to: 'taft', mode: 'bus', minutes: 18, line: 'EDSA Carousel bus' },
  { from: 'pitx', to: 'buendia', mode: 'bus', minutes: 20, line: 'PITX–Taft / Buendia bus' },
  { from: 'buendia', to: 'espana', mode: 'bus', minutes: 28, line: 'Taft–España UV Express / bus / jeepney' },
  { from: 'vitocruz', to: 'lawton', mode: 'jeepney', minutes: 14, line: 'Taft Ave jeepney (DLSU–Lawton)' },
  { from: 'lawton', to: 'quiapo', mode: 'jeepney', minutes: 8, line: 'Lawton–Quiapo jeepney' },
  { from: 'lawton', to: 'divisoria', mode: 'jeepney', minutes: 15, line: 'Lawton–Divisoria jeepney' },
  { from: 'quiapo', to: 'espana', mode: 'jeepney', minutes: 10, line: 'Quiapo–España / Fairview jeepney' },
  { from: 'quiapo', to: 'recto', mode: 'jeepney', minutes: 6, line: 'Quiapo–Recto jeepney' },
  { from: 'divisoria', to: 'recto', mode: 'jeepney', minutes: 10, line: 'Divisoria–Recto / Morayta jeepney' },
  { from: 'divisoria', to: 'espana', mode: 'jeepney', minutes: 16, line: 'Divisoria–Morayta / Gastambide jeepney' },
  { from: 'recto', to: 'espana', mode: 'jeepney', minutes: 8, line: 'Recto–Morayta / España jeepney' },
  { from: 'espana', to: 'quezon-ave', mode: 'jeepney', minutes: 20, line: 'España–Quezon Ave / Fairview jeepney or UV Express' },
  { from: 'espana', to: 'philcoa', mode: 'bus', minutes: 28, line: 'España–Commonwealth / Fairview bus or UV Express' },
  { from: 'quiapo', to: 'pureza', mode: 'jeepney', minutes: 15, line: 'Quiapo–Pasig / Sta. Mesa jeepney' },
  { from: 'pureza', to: 'shaw', mode: 'jeepney', minutes: 22, line: 'Sta. Mesa–Shaw Blvd / Pasig jeepney' },

  // MRT-3 & EDSA Carousel Corridor
  { from: 'taft', to: 'oneayala', mode: 'train', minutes: 8, line: 'MRT-3 (Taft–Ayala)' },
  { from: 'oneayala', to: 'guadalupe', mode: 'train', minutes: 6, line: 'MRT-3 (Ayala–Guadalupe)' },
  { from: 'guadalupe', to: 'shaw', mode: 'train', minutes: 5, line: 'MRT-3 (Guadalupe–Shaw Blvd)' },
  { from: 'shaw', to: 'ortigas', mode: 'train', minutes: 3, line: 'MRT-3 (Shaw Blvd–Ortigas)' },
  { from: 'ortigas', to: 'cubao', mode: 'train', minutes: 8, line: 'MRT-3 (Ortigas–Araneta Center Cubao)' },
  { from: 'cubao', to: 'quezon-ave', mode: 'train', minutes: 8, line: 'MRT-3 (Cubao–Quezon Ave)' },
  { from: 'quezon-ave', to: 'north-edsa', mode: 'train', minutes: 5, line: 'MRT-3 (Quezon Ave–North Ave)' },
  { from: 'taft', to: 'oneayala', mode: 'bus', minutes: 18, line: 'EDSA Carousel bus' },
  { from: 'oneayala', to: 'ortigas', mode: 'bus', minutes: 22, line: 'EDSA Carousel bus' },
  { from: 'ortigas', to: 'north-edsa', mode: 'bus', minutes: 28, line: 'EDSA Carousel bus' },
  { from: 'north-edsa', to: 'balintawak', mode: 'bus', minutes: 12, line: 'EDSA Carousel bus' },
  { from: 'balintawak', to: 'monumento', mode: 'bus', minutes: 10, line: 'EDSA Carousel bus' },

  // C-5 / Taguig / Pasig / Rizal Corridors
  { from: 'marketmarket', to: 'oneayala', mode: 'bus', minutes: 16, line: 'BGC Bus (East / Central Route)' },
  { from: 'marketmarket', to: 'guadalupe', mode: 'jeepney', minutes: 16, line: 'Guadalupe–Market! Market! / FTI jeepney' },
  { from: 'marketmarket', to: 'pasig', mode: 'jeepney', minutes: 18, line: 'Market! Market!–Pasig Palengke UV / jeepney' },
  { from: 'marketmarket', to: 'ortigas', mode: 'bus', minutes: 22, line: 'C-5 / BGC bus or UV Express' },
  { from: 'marketmarket', to: 'katipunan-ateneo', mode: 'bus', minutes: 38, line: 'Taguig Metrolink Bus (Market! Market!–Katipunan / SM North via C-5)' },
  { from: 'katipunan-ateneo', to: 'north-edsa', mode: 'bus', minutes: 28, line: 'Metrolink Bus (Katipunan–SM North EDSA)' },
  { from: 'shaw', to: 'pasig', mode: 'jeepney', minutes: 18, line: 'Shaw Crossing–Pasig Palengke jeepney' },
  { from: 'ortigas', to: 'cainta', mode: 'bus', minutes: 24, line: 'Ortigas Ave Ext bus / jeepney (Galleria–Cainta / Taytay)' },
  { from: 'pasig', to: 'cainta', mode: 'jeepney', minutes: 20, line: 'Pasig–Cainta / Marikina jeepney' },
  { from: 'cainta', to: 'taytay', mode: 'jeepney', minutes: 14, line: 'Ortigas Ave Ext jeepney / bus (Cainta–Taytay)' },
  { from: 'cainta', to: 'marikina-lrt', mode: 'jeepney', minutes: 18, line: 'Cainta Junction–Sta. Lucia / Tropical jeepney' },
  { from: 'taytay', to: 'antipolo-lrt', mode: 'jeepney', minutes: 28, line: 'Taytay–Antipolo / Masinag jeepney' },

  // LRT-2 Full Corridor (Recto -> Pureza -> Cubao -> Katipunan -> Santolan -> Marikina-Pasig -> Antipolo)
  { from: 'recto', to: 'pureza', mode: 'train', minutes: 6, line: 'LRT-2 (Recto–Pureza)' },
  { from: 'pureza', to: 'cubao', mode: 'train', minutes: 12, line: 'LRT-2 (Pureza–Araneta Center Cubao)' },
  { from: 'cubao', to: 'katipunan-lrt', mode: 'train', minutes: 8, line: 'LRT-2 (Cubao–Katipunan)' },
  { from: 'katipunan-lrt', to: 'santolan-lrt', mode: 'train', minutes: 4, line: 'LRT-2 (Katipunan–Santolan)' },
  { from: 'santolan-lrt', to: 'marikina-lrt', mode: 'train', minutes: 4, line: 'LRT-2 (Santolan–Marikina–Pasig)' },
  { from: 'marikina-lrt', to: 'antipolo-lrt', mode: 'train', minutes: 5, line: 'LRT-2 (Marikina–Pasig–Antipolo)' },

  // Katipunan, Marikina, Commonwealth, Fairview & Novaliches
  { from: 'katipunan-lrt', to: 'katipunan-ateneo', mode: 'jeepney', minutes: 8, line: 'Katipunan–UP Campus jeepney (under the flyover)' },
  { from: 'katipunan-ateneo', to: 'philcoa', mode: 'jeepney', minutes: 18, line: 'Katipunan–UP / Commonwealth jeepney' },
  { from: 'katipunan-lrt', to: 'marikina', mode: 'jeepney', minutes: 20, line: 'Cubao / Katipunan–Marikina Bayan jeepney' },
  { from: 'marikina-lrt', to: 'marikina', mode: 'jeepney', minutes: 15, line: 'Sta. Lucia–Marikina Bayan jeepney' },
  { from: 'quezon-ave', to: 'philcoa', mode: 'jeepney', minutes: 12, line: 'Quezon Ave–Philcoa / Fairview jeepney' },
  { from: 'north-edsa', to: 'philcoa', mode: 'jeepney', minutes: 15, line: 'SM North–UP Campus / Philcoa jeepney' },
  { from: 'cubao', to: 'philcoa', mode: 'jeepney', minutes: 22, line: 'Cubao–Fairview / Philcoa jeepney or bus' },
  { from: 'philcoa', to: 'fairview', mode: 'bus', minutes: 28, line: 'Commonwealth Ave bus / modern jeepney (Philcoa–SM Fairview)' },
  { from: 'north-edsa', to: 'novaliches', mode: 'jeepney', minutes: 28, line: 'SM North–Novaliches UV Express / modern jeepney' },
  { from: 'novaliches', to: 'fairview', mode: 'jeepney', minutes: 16, line: 'Novaliches–SM Fairview jeepney' },

  // North Metro Manila & Bulacan (MacArthur Hwy / NLEX)
  { from: 'monumento', to: 'valenzuela', mode: 'jeepney', minutes: 18, line: 'MacArthur Hwy jeepney (Monumento–Valenzuela)' },
  { from: 'valenzuela', to: 'meycauayan', mode: 'jeepney', minutes: 18, line: 'MacArthur Hwy jeepney (Valenzuela–Meycauayan)' },
  { from: 'meycauayan', to: 'bocaue', mode: 'jeepney', minutes: 20, line: 'MacArthur Hwy jeepney (Meycauayan–Bocaue)' },
  { from: 'bocaue', to: 'malolos', mode: 'jeepney', minutes: 28, line: 'MacArthur Hwy jeepney / bus (Bocaue–Malolos)' },
  { from: 'malolos', to: 'north-edsa', mode: 'bus', minutes: 55, line: 'NLEX P2P / provincial bus (Malolos–Trinoma / SM North)' },
  { from: 'malolos', to: 'cubao', mode: 'bus', minutes: 70, line: 'NLEX provincial bus (Malolos–Cubao)' },
  { from: 'malolos', to: 'monumento', mode: 'bus', minutes: 55, line: 'NLEX / MacArthur Hwy bus (Malolos–Monumento)' },
  { from: 'bocaue', to: 'north-edsa', mode: 'bus', minutes: 35, line: 'NLEX provincial bus (Bocaue–SM North / Trinoma)' },
  { from: 'bocaue', to: 'balintawak', mode: 'bus', minutes: 28, line: 'NLEX provincial bus (Bocaue–Balintawak)' },
  { from: 'balintawak', to: 'novaliches', mode: 'jeepney', minutes: 24, line: 'Quirino Hwy jeepney / bus (Balintawak–Novaliches)' },
]

// Verified station-by-station + track-curve coordinates matching the actual MRT-3, LRT-2, and LRT-1 viaducts on OpenStreetMap
export const RAIL_TRACKS = {
  'MRT-3': [
    [14.53758, 121.00136], // Taft Avenue
    [14.53785, 121.0086], // EDSA–Tramo curve
    [14.5396, 121.0145], // EDSA–Malibay
    [14.54195, 121.01939], // Magallanes
    [14.5457, 121.0239], // EDSA–Pasong Tamo
    [14.54919, 121.02792], // Ayala (One Ayala)
    [14.55437, 121.03422], // Buendia
    [14.5582, 121.0389], // EDSA–Kalayaan
    [14.5612, 121.0422], // EDSA–Estrella / Rockwell
    [14.56711, 121.04554], // Guadalupe
    [14.56845, 121.04596], // Guadalupe Bridge (Pasig River)
    [14.57377, 121.04819], // Boni
    [14.5774, 121.0508], // EDSA–Pioneer / Reliance
    [14.58107, 121.05348], // Shaw Boulevard
    [14.5847, 121.0554], // EDSA–Megamall
    [14.58786, 121.05672], // Ortigas
    [14.59222, 121.0583], // EDSA Shrine / Ortigas Ave flyover
    [14.5961, 121.0594], // EDSA–Corinthian bend
    [14.6, 121.0596], // EDSA–White Plains / People Power Monument
    [14.6041, 121.0581], // EDSA–Bonny Serrano
    [14.60786, 121.05652], // Santolan–Annapolis
    [14.6141, 121.0536], // EDSA–Main Ave / Crame
    [14.61948, 121.05107], // Araneta Center–Cubao (MRT-3)
    [14.6238, 121.049], // EDSA–Aurora / P. Tuazon
    [14.6295, 121.0462], // EDSA–Nepamart / Ermin Garcia
    [14.63535, 121.04329], // GMA Kamuning
    [14.6391, 121.0409], // EDSA–Timog
    [14.64244, 121.03867], // Quezon Avenue
    [14.6476, 121.0354], // EDSA–West Ave
    [14.65271, 121.03207], // North Avenue (SM North / Trinoma)
  ],
  'LRT-2': [
    [14.6035, 120.9834], // Recto
    [14.602, 120.9882], // Recto–Mendiola bend
    [14.6009, 120.9927], // Legarda
    [14.6011, 120.999], // Nagtahan curve
    [14.6017, 121.0052], // Pureza
    [14.6027, 121.0115], // R. Magsaysay Blvd
    [14.6039, 121.0169], // V. Mapa
    [14.6068, 121.0218], // Sta. Mesa–Aurora curve
    [14.6106, 121.0261], // J. Ruiz
    [14.6133, 121.0339], // Gilmore
    [14.6161, 121.0384], // Aurora Blvd–Broadway
    [14.6186, 121.0427], // Betty Go–Belmonte
    [14.6209, 121.0481], // Aurora Blvd–EDSA approach
    [14.6229, 121.0531], // Araneta Center–Cubao (LRT-2)
    [14.6256, 121.059], // Aurora Blvd–20th Ave
    [14.628, 121.0647], // Anonas
    [14.6296, 121.069], // Aurora Blvd–Katipunan approach
    [14.6311, 121.073], // Katipunan
    [14.6267, 121.0795], // Aurora Blvd–Marikina River bridge
    [14.6221, 121.0859], // Santolan
    [14.6203, 121.1003], // Marikina–Pasig (Sta. Lucia)
    [14.6225, 121.1112], // Marcos Hwy–Filinvest East
    [14.6247, 121.1211], // Antipolo (Masinag)
  ],
  'LRT-1': [
    [14.4853, 120.98956], // Dr. Santos (Sucat)
    [14.4922, 120.9922], // C-5 Ext–Ninoy Aquino approach
    [14.49864, 120.99436], // Ninoy Aquino Avenue
    [14.5041, 120.9929], // Parañaque River viaduct
    [14.50831, 120.99128], // PITX (Asia World)
    [14.5135, 120.9921], // Roxas Blvd–Aseana
    [14.51843, 120.99299], // MIA Road
    [14.5245, 120.993], // Macapagal–Aseana
    [14.53028, 120.99294], // Redemptorist–Aseana
    [14.53424, 120.99841], // Baclaran
    [14.5366, 121.0004], // EDSA / Taft
    [14.5422, 120.9995], // Taft–Pasay
    [14.5476, 120.9986], // Libertad
    [14.5525, 120.9973], // Gil Puyat (Buendia)
    [14.558, 120.996], // Taft–Buendia–Vito Cruz
    [14.5634, 120.9947], // Vito Cruz
    [14.5702, 120.9915], // Quirino
    [14.5765, 120.9881], // Pedro Gil
    [14.5822, 120.9857], // Taft–Padre Faura
    [14.5876, 120.9834], // United Nations
    [14.5928, 120.9816], // Central Terminal
    [14.5958, 120.9806], // Pasig River viaduct curve
    [14.5989, 120.9813], // Carriedo
    [14.6053, 120.9821], // Doroteo Jose (Recto)
    [14.6112, 120.9825], // Bambang
    [14.6168, 120.9827], // Tayuman
    [14.6226, 120.9829], // Blumentritt
    [14.6267, 120.9818], // Rizal Ave–Abad Santos bend
    [14.6306, 120.9814], // Abad Santos
    [14.6361, 120.9823], // R. Papa
    [14.6445, 120.9836], // 5th Avenue
    [14.6542, 120.9839], // Monumento
    [14.6562, 120.9942], // EDSA–Bagong Barrio bend
    [14.6574, 121.0039], // Balintawak
  ],
}

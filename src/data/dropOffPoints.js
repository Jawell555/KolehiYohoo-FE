// Places chosen by the team where passengers get off a jeepney and, from there, ride a
// tricycle to nearby schools. They are NOT drawn on the map: the route suggestions just
// use them, so a jeepney ride that ends close to one of them ends exactly there.
//
// kind: 'jeepney'  -> major jeepney drop-off point
//       'tricycle' -> tricycle stand to ride from after the jeepney
//
// To add one: click the map in "Choose another starting point", copy the coordinates
// from the bar at the top of the map and add an entry here.
export const DROP_OFF_POINTS = [
  {
    id: 'binan-jeepney-dropoff',
    kind: 'jeepney',
    name: 'Biñan jeepney drop-off',
    lat: 14.3324,
    lng: 121.0821,
  },
  {
    id: 'binan-jeepney-dropoff-tricycle',
    kind: 'tricycle',
    name: 'Tricycle stand at the Biñan jeepney drop-off',
    lat: 14.332774,
    lng: 121.082829,
  },
]

// Places where passengers must NOT be told to board, change or get off. Any route whose
// stop falls within `radius` meters of one of these is not suggested with that stop.
export const NO_STOP_POINTS = [
  {
    id: 'south-city-drive-no-stop',
    name: 'South City Drive (not a drop-off point)',
    lat: 14.324314,
    lng: 121.073477,
    radius: 200,
  },
  {
    // Near PUP CITE (Biñan): the highway junction where the automatic route told students to
    // switch to a tricycle. The hand-picked route (Pavilion Mall) is used instead.
    id: 'san-vicente-junction-no-stop-pup-cite',
    name: 'Highway junction near San Vicente (not a drop-off point)',
    lat: 14.33279,
    lng: 121.082761,
    radius: 250,
    // Only applies when the student starts within `radius` meters of this spot.
    whenStartNear: { lat: 14.3438, lng: 121.06889, radius: 1500 },
  },
]

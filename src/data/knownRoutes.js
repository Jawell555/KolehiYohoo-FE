// Jeepney / bus routes that local commuters know but the map data cannot tell us.
// They are suggested FIRST when the student starts near the first stop and the school matches.
//
// HOW TO ADD ONE
//  1. Copy an entry below and change the text.
//  2. For every stop, get the coordinates: on a school's "Possible Routes" tab click
//     "Choose another starting point", click the exact spot on the map (jeepney stop,
//     corner, rotunda) and copy the numbers shown in the bar at the top of the map.
//  3. Put them in `lat` and `lng`. Entries with a missing lat / lng are ignored.
//
// FIELDS
//   school        words that must ALL appear in the school name (case does not matter)
//   maxStartMeters  how far from the first stop the student may start (straight line)
//   legs          in order. mode: 'jeepney' | 'bus' | 'tricycle' | 'walk' | 'train'
//                 `from` and `to` are stops. A leg's `from` is the previous leg's `to`,
//                 so only the first leg has `from`. The last `to` can be left out to end
//                 at the school.
//                 Optional per leg: minutes, fare, text (the sentence shown to the student)

export const KNOWN_ROUTES = [
  {
    id: 'binan-nh1-carmona-via-olivares',
    school: ['cavite state', 'carmona'],
    title: 'Jeepney to Olivares, then jeepney to Carmona Rotonda, then walk',
    note: 'Ride a jeepney along National Highway 1 to Olivares, change to a jeepney bound for Carmona, and get off at the Carmona Rotonda in front of Market Road. Confirm the line and fare with the driver.',
    maxStartMeters: 4000,
    legs: [
      {
        mode: 'jeepney',
        from: { name: 'National Highway 1, Biñan', lat: null, lng: null },
        to: { name: 'Olivares', lat: null, lng: null },
        text: 'Ride a jeepney along National Highway 1 to Olivares.',
      },
      {
        mode: 'jeepney',
        to: { name: 'Carmona Rotonda (in front of Market Road)', lat: null, lng: null },
        text: 'At Olivares, change to another jeepney bound for Carmona. Get off at the Carmona Rotonda, in front of Market Road.',
      },
      {
        mode: 'walk',
        text: 'Walk from the Carmona Rotonda to the campus.',
      },
    ],
  },
]

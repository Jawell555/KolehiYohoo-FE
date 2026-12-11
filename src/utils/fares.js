// Official LTFRB / LRTA / MRTC baseline fare estimation for suggested Philippine commute routes

function detectRailLine(leg) {
  const text = `${leg.railLine || ''} ${leg.instructions || ''}`
  const m = text.match(/\b(LRT-1|LRT-2|MRT-3)\b/i)
  return m ? m[1].toUpperCase() : ''
}

function railFareAmount(line, km) {
  if (line === 'MRT-3') {
    if (km <= 2.5) return 13
    if (km <= 5.0) return 16
    if (km <= 9.5) return 20
    if (km <= 13.5) return 24
    return 28
  }
  if (line === 'LRT-2') {
    if (km <= 3.5) return 15
    if (km <= 6.5) return 20
    if (km <= 10.5) return 25
    if (km <= 14.0) return 30
    return 35
  }
  if (line === 'LRT-1') {
    if (km <= 2.5) return 15
    if (km <= 5.5) return 20
    if (km <= 9.0) return 25
    if (km <= 13.0) return 30
    if (km <= 17.0) return 35
    if (km <= 21.0) return 40
    return 45
  }
  return km <= 4 ? 15 : Math.min(35, 15 + Math.ceil((km - 4) / 3.5) * 5)
}

export function estimateLegFare(leg) {
  if (!leg || leg.mode === 'walk') {
    return { amount: 0, label: null }
  }
  const km = Math.max(0.2, (leg.meters || 0) / 1000)
  let amount

  if (leg.mode === 'tricycle') {
    amount = km <= 1.0 ? 20 : 20 + Math.ceil(km - 1.0) * 10
    amount = Math.min(60, amount)
  } else if (leg.mode === 'jeepney') {
    // LTFRB baseline: ₱13 first 4 km + ₱1.80 per succeeding km
    amount = km <= 4.0 ? 13 : Math.round(13 + (km - 4.0) * 1.8)
  } else if (leg.mode === 'bus') {
    // LTFRB aircon city / provincial bus baseline: ₱15 first 5 km + ₱2.55/km
    const raw = km <= 5.0 ? 15 : 15 + (km - 5.0) * 2.55
    amount = raw <= 25 ? Math.round(raw) : Math.round(raw / 5) * 5
  } else if (leg.mode === 'train') {
    amount = railFareAmount(detectRailLine(leg), km)
  } else {
    amount = Math.max(15, Math.round(15 + Math.max(0, km - 4.0) * 2.0))
  }

  return { amount, label: `~₱${amount}` }
}

export function applyEstimatedFares(route) {
  if (!route || route.source === 'verified') return route
  let total = 0
  for (const leg of route.legs || []) {
    const est = estimateLegFare(leg)
    leg.estimatedFareAmount = est.amount
    leg.fare = est.label
    total += est.amount
  }
  route.estimatedFareAmount = total
  route.fare = total > 0 ? `~₱${total}` : null
  return route
}

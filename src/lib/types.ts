export type SegmentKey = 'parking' | 'entrance' | 'elevator' | 'restroom'
export type Status = 'ok' | 'blocked' | 'unknown'
export type Shown = Status | 'mine' // 'mine': unknown in the data, confirmed by the user on this device
export type RoadText = { text: string; model: string; question: string }
export type Mode = 'stroller' | 'wheelchair'
export type Segment = {
  status: Status
  text: string
  mentions: number
  quote: { model: string; question: string; text: string } | null
}
export type FacilityKey = 'diaper' | 'nursing' | 'parking' | 'restroom'
export type Facility = { state: 'yes' | 'no' | 'unclear' | 'none'; text: string }
export type Place = {
  id: string
  title: string
  address: string
  sido: string
  phone: string
  genrankSlug: string
  answers: number
  questions: string[]
  segments: Record<SegmentKey, Segment>
  road: RoadText[]
  facilities: Record<FacilityKey, Facility>
  stroller: string
  wheelchair: string
}
export type Question = { slug: string; text: string; answers: number; places: string[] }

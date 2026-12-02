export const SERVICES = {
  reels: 'Reels',
  carousel: 'Carousel',
  staticPost: 'Static Post',
  story: 'Story',
  gmbPost: 'GMB Post',
  adVideos: 'Ad Videos',
}

export const serviceDefaults = () =>
  Object.fromEntries(
    Object.keys(SERVICES).map((service) => [
      service,
      { targetQuantity: 0, description: '' },
    ]),
  )

export const isValidMonth = (month) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month)

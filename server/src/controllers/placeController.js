import { searchPlaces } from '../services/placeService.js';

export const searchPlacesHandler = async (req, res) => {
  const { q, limit } = req.validatedQuery;
  const places = await searchPlaces(q, limit);
  res.json({ places });
};

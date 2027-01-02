/** The places one can go down to. Every one is a real spot and time from which the fossils of its animals are known. */
export interface Place { id: string; ma: number; name: string; /** on the pin */ short: string; /** the known place it moves with */ near: string; today: string; what: string }
export const PLACES: Place[] = [
  { id: 'hell', ma: 67, name: 'עמק הל קריק', short: 'העמק', near: 'מונטנה, ארצות הברית', today: 'מונטנה, ארצות הברית', what: 'עמק נהר לח וחם, עם יערות של עצי מחט, דקלים ושרכים. חיים בו טירנוזאורוס, טריצרטופס, אדמונטוזאורוס ואנקילוזאורוס.' },
];

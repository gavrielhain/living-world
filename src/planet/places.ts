/** The places one can go down to. Every one is a real spot and time from which the fossils of its animals are known. */
export interface Place { id: string; ma: number; name: string; /** on the pin */ short: string; /** the known place it moves with */ near: string; today: string; what: string }
export const PLACES: Place[] = [
  { id: 'hell', ma: 67, name: 'עמק הל קריק', short: 'העמק', near: 'מונטנה, ארצות הברית', today: 'מונטנה, ארצות הברית', what: 'עמק נהר לח וחם, עם יערות של עצי מחט, דקלים ושרכים. חיים בו טירנוזאורוס, טריצרטופס, אדמונטוזאורוס ואנקילוזאורוס.' },
  { id: 'ice', ma: 0.035, name: 'עמק הריין בעידן הקרח', short: 'עידן הקרח', near: 'גרמניה', today: 'עמק הריין העליון, גרמניה', what: 'ערבה קרה ויבשה של עשב, עם מעט אורנים ושלג. רועים בה ממותות, ביזונים, איילים ענקים וקרנף צמרי, ואריות המערות בעקבותיהם.' },
];

import {provinceOptions} from '../projects/locations';

/** Company location choices are independent from project/work-site locations. */
export const companyOtherLocations = ['Khác', 'Nước ngoài'] as const;
export const companyProvinceOptions: readonly string[] = [...provinceOptions, ...companyOtherLocations];
export function isOtherCompanyLocation(value: string) {
  return companyOtherLocations.some(option => option === value);
}
export function normalizeOtherCompanyLocation(value: string) {
  const key=value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
  if (key==='khac' || key==='other') return 'Khác';
  if (['nuoc ngoai','o nuoc ngoai','foreign','overseas','international'].includes(key)) return 'Nước ngoài';
  return value;
}

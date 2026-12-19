import type { RoleId, Student } from '@/types';

/** 演示班级的基本信息 */
export const DEMO_CLASS = {
  className: '动物科学 2602',
  term: '2026-2027 第一学期',
  slogan: '把班级事务放回一个工作台',
  masterName: '王建国',
  note: '演示站点：所有数据仅保存在当前浏览器，可随意操作与重置。',
};

export const DEMO_PREFIX = 'DEMO1';

/** 演示环境固定的岗位口令（不参与真实登录） */
export const DEMO_CODES: Partial<Record<RoleId, string>> = {
  monitor: 'MONIT',
  secretary: 'SECRT',
  academic: 'ACADE',
  psych: 'PSYCH',
  welfare: 'WELFA',
  life: 'LIFEC',
  artsport: 'ARTSP',
  sports: 'SPORT',
  publicity: 'PUBLI',
  organize: 'ORGAN',
  girls: 'GIRLS',
  dormhead: 'DORMH',
};

interface SeedPerson {
  name: string;
  gender: 'male' | 'female';
  roles: RoleId[];
  dorm: string;
  hometown: string;
}

const PEOPLE: SeedPerson[] = [
  { name: '陈星宇', gender: 'male', roles: ['monitor'], dorm: 'A-101', hometown: '湖北武汉' },
  { name: '林知夏', gender: 'female', roles: ['secretary'], dorm: 'B-201', hometown: '湖北宜昌' },
  { name: '周砚清', gender: 'male', roles: ['academic'], dorm: 'A-101', hometown: '湖南长沙' },
  { name: '苏念安', gender: 'female', roles: ['psych'], dorm: 'B-201', hometown: '河南郑州' },
  { name: '顾南风', gender: 'male', roles: ['welfare'], dorm: 'A-102', hometown: '江苏南京' },
  { name: '沈听澜', gender: 'female', roles: ['life'], dorm: 'B-202', hometown: '浙江杭州' },
  { name: '程亦帆', gender: 'male', roles: ['artsport'], dorm: 'A-102', hometown: '四川成都' },
  { name: '许星野', gender: 'male', roles: ['sports'], dorm: 'A-103', hometown: '山东济南' },
  { name: '方予棠', gender: 'female', roles: ['publicity'], dorm: 'B-202', hometown: '福建厦门' },
  { name: '韩牧之', gender: 'male', roles: ['organize'], dorm: 'A-103', hometown: '陕西西安' },
  { name: '夏栀白', gender: 'female', roles: ['girls'], dorm: 'B-201', hometown: '广东广州' },
  { name: '罗嘉树', gender: 'male', roles: ['dormhead'], dorm: 'A-101', hometown: '湖北襄阳' },
  { name: '叶清和', gender: 'female', roles: ['dormhead'], dorm: 'B-201', hometown: '江西南昌' },
  { name: '高远航', gender: 'male', roles: ['dormhead'], dorm: 'A-102', hometown: '安徽合肥' },
  { name: '蒋雨桐', gender: 'female', roles: ['dormhead'], dorm: 'B-202', hometown: '重庆' },
  { name: '张亦舒', gender: 'female', roles: [], dorm: 'B-202', hometown: '湖北荆州' },
  { name: '李承泽', gender: 'male', roles: [], dorm: 'A-104', hometown: '河南洛阳' },
  { name: '王知遥', gender: 'female', roles: [], dorm: 'B-203', hometown: '湖南岳阳' },
  { name: '赵晏宁', gender: 'male', roles: [], dorm: 'A-104', hometown: '湖北黄石' },
  { name: '孙可盈', gender: 'female', roles: [], dorm: 'B-203', hometown: '广东佛山' },
  { name: '刘书言', gender: 'male', roles: [], dorm: 'A-104', hometown: '山东青岛' },
  { name: '吴轻舟', gender: 'male', roles: [], dorm: 'A-101', hometown: '江苏苏州' },
  { name: '郑婉之', gender: 'female', roles: [], dorm: 'B-201', hometown: '浙江宁波' },
  { name: '冯时雨', gender: 'female', roles: [], dorm: 'B-203', hometown: '四川绵阳' },
];

export function demoStudents(): Student[] {
  return PEOPLE.map((person, index) => ({
    id: `stu-20263022${String(101 + index).padStart(4, '0')}`,
    name: person.name,
    gender: person.gender,
    studentNo: `20263022${String(101 + index).padStart(4, '0')}`,
    roles: person.roles,
    dorm: person.dorm,
    phone: `1380000${String(1000 + index).slice(-4)}`,
    hometown: person.hometown,
    tags: [],
    honors: [],
  }));
}

/** 演示班级内置的岗位（与名册职务对应） */
export const DEMO_ROLES: RoleId[] = [
  'monitor',
  'secretary',
  'academic',
  'psych',
  'welfare',
  'life',
  'artsport',
  'sports',
  'publicity',
  'organize',
  'girls',
  'dormhead',
];

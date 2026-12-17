import { TEAM_COLORS } from './palette'

// Đội dựng sẵn theo con vật (Kenney Cube Pets, CC0); ảnh tìm lại theo tên đội Backend trả về.
export const ANIMAL_TEAMS = [
  ['Đội Thỏ', 'bunny'], ['Đội Gấu Trúc', 'panda'], ['Đội Mèo', 'cat'],
  ['Đội Sư Tử', 'lion'], ['Đội Chó', 'dog'], ['Đội Gà Con', 'chick'],
].map(([teamName, file], index) => ({ teamName, teamColor: TEAM_COLORS[index], image: `/assets/teams/${file}.png` }))

export const teamImage = (teamName: string) => ANIMAL_TEAMS.find((team) => team.teamName === teamName)?.image

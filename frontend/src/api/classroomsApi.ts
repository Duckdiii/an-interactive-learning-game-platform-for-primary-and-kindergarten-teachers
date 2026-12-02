import type { ApiSuccessResponse } from '../types/api'
import type { Classroom, ClassroomInput, ClassroomStudent } from '../types/classroom.types'
import axiosInstance from './axiosInstance'

/** GET /classrooms: lớp học của giáo viên đang đăng nhập (sắp theo tên lớp). */
export async function fetchClassrooms() {
  const response = await axiosInstance.get<ApiSuccessResponse<Classroom[]>>('/classrooms')

  return response.data.data
}

/** POST /classrooms: thêm lớp. */
export async function createClassroom(input: ClassroomInput) {
  const response = await axiosInstance.post<ApiSuccessResponse<Classroom>>('/classrooms', input)

  return response.data.data
}

export async function updateClassroom(classroomId: string, input: ClassroomInput) {
  const response = await axiosInstance.put<ApiSuccessResponse<Classroom>>('/classrooms/' + encodeURIComponent(classroomId), input)

  return response.data.data
}

/** DELETE /classrooms/{classroomId}: xóa lớp; trò chơi và phiên đã có không bị ảnh hưởng. */
export async function deleteClassroom(classroomId: string) {
  await axiosInstance.delete(`/classrooms/${encodeURIComponent(classroomId)}`)
}

/** GET /classrooms/{classroomId}/students: danh sách học sinh của lớp, đúng thứ tự giáo viên nhập. */
export async function fetchClassroomStudents(classroomId: string) {
  const response = await axiosInstance.get<ApiSuccessResponse<ClassroomStudent[]>>(`/classrooms/${encodeURIComponent(classroomId)}/students`)

  return response.data.data
}

/** PUT /classrooms/{classroomId}/students: thay cả danh sách; mục có studentId được giữ (đổi tên), mục thiếu bị xóa. */
export async function replaceClassroomStudents(classroomId: string, students: { studentId?: string; displayName: string }[]) {
  const response = await axiosInstance.put<ApiSuccessResponse<ClassroomStudent[]>>(`/classrooms/${encodeURIComponent(classroomId)}/students`, { students })

  return response.data.data
}

package com.aigameplatform.backend.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Một học sinh trong danh sách lớp do giáo viên nhập: chỉ tên gọi ở lớp, dùng để nối kết quả giữa các buổi chơi. */
@Entity
@Table(name = "classroom_students")
@Getter
@Setter
@NoArgsConstructor
public class ClassroomStudent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "classroom_id")
    private Classroom classroom;

    @Column(nullable = false, length = 30)
    private String displayName;

    @Column(nullable = false)
    private int sortOrder;
}

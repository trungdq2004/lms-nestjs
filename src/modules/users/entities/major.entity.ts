import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('majors')
export class Major {
  @PrimaryGeneratedColumn({ name: 'major_id' })
  majorId: number;

  @Column({ name: 'major_code', type: 'varchar', length: 2, unique: true })
  majorCode: string;

  @Column({ name: 'major_name', type: 'varchar', length: 255 })
  majorName: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

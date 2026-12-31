import { ITrainerProfileDocument } from "../../../modules/trainer/model/trainer-profile.model";
import { IBaseRepository } from "@/modules/base/interface/base-repository.interface";
import { PaginationMeta } from "@/modules/base/interface/common.interface";
import {
  ITrainerWithProfile,
  ReapplyTrainerData,
  TrainerProfile,
  TrainerStatusResponse,
} from "@/modules/trainer/interface/trainer.interface";

export interface ITrainerProfileRepository extends IBaseRepository<
  TrainerProfile,
  ITrainerProfileDocument
> {
  findByUserId(userId: string): Promise<TrainerProfile | null>;
  findUserIdsByProfileIds(
    ids: string[],
  ): Promise<{ profileId: string; userId: string }[]>;
  createProfile(data: Partial<TrainerProfile>): Promise<void>;
  updateToReapply(userId: string, data: ReapplyTrainerData): Promise<void>;
  fetchTrainerStatus(userId: string): Promise<TrainerStatusResponse | null>;

  findAllWithUserPaginated(
    search?: string,
    sortBy?: string,
    sortOrder?: "asc" | "desc",
    page?: number,
    limit?: number,
    status?: string,
  ): Promise<{ data: ITrainerWithProfile[]; pagination: PaginationMeta }>;

  findByIdWithUser(profileId: string): Promise<ITrainerWithProfile | null>;

  updateVerificationStatus(
    profileId: string,
    status: string,
    rejectionReason?: string | null,
  ): Promise<ITrainerProfileDocument | null>;

  getApprovedTrainersPaginated(
    page: number,
    limit: number,
    search?: string,
    sortBy?: string,
    sortOrder?: "asc" | "desc",
    specializationId?: string,
    minExperience?: number,
    maxExperience?: number,
  ): Promise<{ data: ITrainerWithProfile[]; total: number }>;

  getTrainerByIdWithUser(
    trainerId: string,
  ): Promise<ITrainerWithProfile | null>;

  findRelatedTrainers(
    specializationIds: string[],
    excludeProfileId: string,
    limit: number,
  ): Promise<ITrainerWithProfile[]>;
}

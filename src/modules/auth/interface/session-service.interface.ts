import { SessionData } from "./auth.interface";
import type { OtpPurpose } from "@/constants/constant.values.ts/otp.constants";

export interface ISessionService {

  createRefreshToken(userId: string, userData: SessionData): Promise<string>;
  
  findUserByRefreshToken(refreshToken: string): Promise<string | null>;
  
  validateRefreshToken(userId: string, refreshToken: string): Promise<boolean>;
  
  getUserSessionData(userId: string): Promise<SessionData | null>;
  
  deleteSession(refreshToken: string): Promise<void>;
  
  markOtpAsVerified(purpose: OtpPurpose, email: string): Promise<void>;
  
  isOtpVerified(purpose: OtpPurpose, email: string): Promise<boolean>;
  
  clearOtpVerification(purpose: OtpPurpose, email: string): Promise<void>;
}
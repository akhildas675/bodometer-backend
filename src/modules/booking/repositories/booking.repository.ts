import { injectable } from "inversify";
import { ClientSession, Types } from "mongoose";
import { BaseRepository } from "@/modules/base/repository/base.repository";
import { IBooking, BookingModel } from "../model/booking.model";
import { BookingSlotSessionModel } from "../model/booking-slot-session.model";
import {
  CreateBookingData,
  IBookingRepository,
} from "../interface/repository.interface/booking-repository.interface";
import { Booking, BookingStatus } from "../interface/domain/booking.interface";

@injectable()
export class BookingRepository
  extends BaseRepository<Booking, IBooking>
  implements IBookingRepository {
  constructor() {
    super(BookingModel);
  }

  protected toInterface(doc: IBooking): Booking {
    return {
      id: doc._id.toString(),
      bookingNumber: doc.bookingNumber,
      trainerId: doc.trainerId.toString(),
      userId: doc.userId.toString(),
      availabilityId: doc.availabilityId ? doc.availabilityId.toString() : undefined,
      serviceId: doc.serviceId.toString(),
      serviceSnapshot: doc.serviceSnapshot
        ? {
          name: doc.serviceSnapshot.name,
          durationMinutes: doc.serviceSnapshot.durationMinutes,
          bookingMode: doc.serviceSnapshot.bookingMode,
        }
        : undefined,
      pricing: doc.pricing
        ? {
          baseAmount: doc.pricing.baseAmount,
          discountAmount: doc.pricing.discountAmount,
          serviceFee: doc.pricing.serviceFee,
          totalAmount: doc.pricing.totalAmount,
          currency: doc.pricing.currency,
        }
        : undefined,
      bookingDate: doc.bookingDate,
      startTime: doc.startTime,
      endTime: doc.endTime,
      bufferEndTime: doc.bufferEndTime,
      status: doc.status as BookingStatus,
      paymentId: doc.paymentId,
      holdToken: doc.holdToken,
      holdExpiresAt: doc.holdExpiresAt,
      price: doc.price,
      attendance: {
        status: doc.attendance?.status || "PENDING",
        markedAt: doc.attendance?.markedAt,
        markedBy: doc.attendance?.markedBy?.toString(),
      },
      cancellation: doc.cancellation
        ? {
          cancelledBy: doc.cancellation.cancelledBy?.toString(),
          reason: doc.cancellation.reason,
          cancelledAt: doc.cancellation.cancelledAt,
        }
        : undefined,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  async createOne(data: CreateBookingData, session?: ClientSession): Promise<Booking> {
    const doc = new BookingModel({
      bookingNumber: data.bookingNumber,
      trainerId: data.trainerId,
      userId: data.userId,
      availabilityId: data.availabilityId,
      serviceId: data.serviceId,
      serviceSnapshot: data.serviceSnapshot || {
        name: "Coaching Session",
        durationMinutes: 60,
        bookingMode: "ONLINE",
      },
      pricing: data.pricing || {
        baseAmount: data.price,
        discountAmount: 0,
        serviceFee: 0,
        totalAmount: data.price,
        currency: "inr",
      },
      bookingDate: data.bookingDate,
      startTime: data.startTime,
      endTime: data.endTime,
      bufferEndTime: data.bufferEndTime,
      status: data.status || "PENDING_PAYMENT",
      paymentId: data.paymentId || "",
      holdToken: data.holdToken,
      holdExpiresAt: data.holdExpiresAt,
      price: data.price,
      attendance: data.attendance || { status: "PENDING" },
      cancellation: data.cancellation,
    });

    await doc.save({ session });
    return this.toInterface(doc);
  }

  async findById(id: string): Promise<Booking | null> {
    const doc = await BookingModel.findById(id).exec();
    return doc ? this.toInterface(doc) : null;
  }

  async findByBookingNumber(bookingNumber: string): Promise<Booking | null> {
    const doc = await BookingModel.findOne({ bookingNumber }).exec();
    return doc ? this.toInterface(doc) : null;
  }

  async findByTrainerAndDate(trainerId: string, date: Date): Promise<Booking[]> {
    // Build UTC-anchored day boundaries so the query is timezone-stable
    // regardless of where the server process is running.
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth();
    const d = date.getUTCDate();
    const startOfDay = new Date(Date.UTC(y, m, d, 0, 0, 0, 0));
    const endOfDay = new Date(Date.UTC(y, m, d, 23, 59, 59, 999));

    const docs = await BookingModel.find({
      trainerId,
      bookingDate: { $gte: startOfDay, $lte: endOfDay },
      status: { $ne: "CANCELLED" },
    }).exec();

    return docs.map((doc) => this.toInterface(doc));
  }

  async findConflictingBookings(
    trainerId: string,
    startTime: Date,
    bufferEndTime: Date,
    excludeBookingId?: string,
  ): Promise<Booking[]> {
    const filter: Record<string, unknown> = {
      trainerId,
      status: { $in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "RESCHEDULE_PENDING"] },
      startTime: { $lt: bufferEndTime },
      bufferEndTime: { $gt: startTime },
    };

    if (excludeBookingId) {
      filter._id = { $ne: excludeBookingId };
    }

    const docs = await BookingModel.find(filter).exec();
    return docs.map((doc) => this.toInterface(doc));
  }

  async findUserConflictingBookings(
    userId: string,
    startTime: Date,
    bufferEndTime: Date,
    excludeBookingId?: string,
  ): Promise<Booking[]> {
    const filter: Record<string, unknown> = {
      userId,
      status: { $in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "RESCHEDULE_PENDING"] },
      startTime: { $lt: bufferEndTime },
      bufferEndTime: { $gt: startTime },
    };

    if (excludeBookingId) {
      filter._id = { $ne: excludeBookingId };
    }

    const docs = await BookingModel.find(filter).exec();
    return docs.map((doc) => this.toInterface(doc));
  }

  async findByUserId(userId: string, options?: { limit?: number; skip?: number }): Promise<Booking[]> {
    const limit = options?.limit || 50;
    const skip = options?.skip || 0;
    const docs = await BookingModel.find({
      userId,
    })
      .sort({ startTime: -1 })
      .limit(limit)
      .skip(skip)
      .exec();
    return docs.map((doc) => this.toInterface(doc));
  }

  async findByTrainerId(trainerId: string, options?: { limit?: number; skip?: number }): Promise<Booking[]> {
    const limit = options?.limit || 50;
    const skip = options?.skip || 0;
    const docs = await BookingModel.find({
      trainerId,
    })
      .sort({ startTime: -1 })
      .limit(limit)
      .skip(skip)
      .exec();
    return docs.map((doc) => this.toInterface(doc));
  }

  async updateStatus(
    id: string,
    status: BookingStatus,
    paymentId?: string,
    session?: ClientSession,
  ): Promise<Booking | null> {
    const updatePayload: Record<string, unknown> = { status };
    if (paymentId) updatePayload.paymentId = paymentId;

    const doc = await BookingModel.findByIdAndUpdate(
      id,
      { $set: updatePayload },
      { new: true, runValidators: true, session },
    ).exec();

    return doc ? this.toInterface(doc) : null;
  }

  async updateById(
    id: string,
    data: Partial<Booking>,
    session?: ClientSession,
  ): Promise<Booking | null> {
    const doc = await BookingModel.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true, runValidators: true, session },
    ).exec();

    return doc ? this.toInterface(doc) : null;
  }

  async updateTimes(
    id: string,
    startTime: Date,
    endTime: Date,
    bufferEndTime: Date,
    bookingDate: Date,
    status?: BookingStatus,
    session?: ClientSession,
  ): Promise<Booking | null> {
    const updatePayload: Record<string, unknown> = {
      startTime,
      endTime,
      bufferEndTime,
      bookingDate,
    };
    if (status) updatePayload.status = status;

    const doc = await BookingModel.findByIdAndUpdate(
      id,
      { $set: updatePayload },
      { new: true, runValidators: true, session },
    ).exec();

    return doc ? this.toInterface(doc) : null;
  }

  async acquireSlotHold(input: {
    trainerId: string;
    serviceId: string;
    startTime: Date;
    endTime: Date;
    userId: string;
    holdToken: string;
    holdExpiresAt: Date;
  }): Promise<boolean> {
    const { trainerId, serviceId, startTime, endTime, userId, holdToken, holdExpiresAt } = input;
    const now = new Date();

    const filter = {
      trainerId: new Types.ObjectId(trainerId),
      serviceId: new Types.ObjectId(serviceId),
      startTime,
      $or: [
        { status: "AVAILABLE" },
        {
          status: "HELD",
          $or: [
            { holdExpiresAt: { $lte: now } },
            { holdExpiresAt: { $exists: false } },
          ],
        },
      ],
    };

    const update = {
      $set: {
        status: "HELD",
        heldBy: new Types.ObjectId(userId),
        holdToken,
        holdExpiresAt,
        endTime,
      },
      $unset: { bookingId: "" },
    };

    const updated = await BookingSlotSessionModel.findOneAndUpdate(
      filter,
      update,
      { new: true },
    ).exec();

    if (updated) return true;

    try {
      await BookingSlotSessionModel.create({
        trainerId,
        serviceId,
        startTime,
        endTime,
        status: "HELD",
        heldBy: userId,
        holdToken,
        holdExpiresAt,
      });
      return true;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        const retry = await BookingSlotSessionModel.findOneAndUpdate(
          filter,
          update,
          { new: true },
        ).exec();
        return Boolean(retry);
      }
      throw error;
    }
  }

  async attachBookingToSlot(
    trainerId: string,
    serviceId: string,
    startTime: Date,
    bookingId: string,
  ): Promise<void> {
    await BookingSlotSessionModel.updateOne(
      {
        trainerId: new Types.ObjectId(trainerId),
        serviceId: new Types.ObjectId(serviceId),
        startTime,
      },
      { $set: { bookingId: new Types.ObjectId(bookingId) } },
    ).exec();
  }

  async confirmSlotHold(input: {
    trainerId: string;
    serviceId: string;
    startTime: Date;
    holdToken: string;
    bookingId: string;
  }): Promise<boolean> {
    const { trainerId, serviceId, startTime, holdToken, bookingId } = input;

    const updated = await BookingSlotSessionModel.findOneAndUpdate(
      {
        trainerId: new Types.ObjectId(trainerId),
        serviceId: new Types.ObjectId(serviceId),
        startTime,
        status: "HELD",
        holdToken,
      },
      {
        $set: {
          status: "BOOKED",
          bookingId: new Types.ObjectId(bookingId),
        },
      },
      { new: true },
    ).exec();

    return Boolean(updated);
  }

  async releaseSlotHold(input: {
    trainerId: string;
    serviceId: string;
    startTime: Date;
    holdToken?: string;
    bookingId?: string;
  }): Promise<void> {
    const { trainerId, serviceId, startTime, holdToken, bookingId } = input;

    const identifierFilter: Record<string, unknown>[] = [];
    if (holdToken) identifierFilter.push({ holdToken });
    if (bookingId) identifierFilter.push({ bookingId: new Types.ObjectId(bookingId) });
    if (identifierFilter.length === 0) return;

    await BookingSlotSessionModel.updateOne(
      {
        trainerId: new Types.ObjectId(trainerId),
        serviceId: new Types.ObjectId(serviceId),
        startTime,
        status: { $in: ["HELD", "BOOKED"] },
        $or: identifierFilter,
      },
      {
        $set: { status: "AVAILABLE" },
        $unset: {
          heldBy: "",
          holdToken: "",
          holdExpiresAt: "",
          bookingId: "",
        },
      },
    ).exec();
  }

  async findStalePendingPayments(cutoff: Date): Promise<Booking[]> {
    const docs = await BookingModel.find({
      status: "PENDING_PAYMENT",
      createdAt: { $lt: cutoff },
    }).exec();
    return docs.map((doc) => this.toInterface(doc));
  }

  async expirePendingBooking(id: string): Promise<Booking | null> {
    const doc = await BookingModel.findOneAndUpdate(
      { _id: id, status: "PENDING_PAYMENT" },
      { $set: { status: "EXPIRED" } },
      { new: true },
    ).exec();
    return doc ? this.toInterface(doc) : null;
  }

  async confirmPendingPayment(id: string, paymentId: string): Promise<Booking | null> {
    const doc = await BookingModel.findOneAndUpdate(
      { _id: id, status: "PENDING_PAYMENT" },
      { $set: { status: "CONFIRMED", paymentId } },
      { new: true },
    ).exec();
    return doc ? this.toInterface(doc) : null;
  }
}

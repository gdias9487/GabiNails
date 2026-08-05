import { z } from "zod";

const phoneRegex = /^\(?\d{2}\)?\s?\d{4,5}-?\d{4}$/;

export const customerFormSchema = z.object({
  name: z
    .string()
    .min(3, "Informe o nome completo")
    .max(80, "Nome muito longo"),
  phone: z
    .string()
    .min(1, "Informe o WhatsApp")
    .refine((v) => {
      const digits = v.replace(/\D/g, "");
      return digits.length === 10 || digits.length === 11;
    }, "WhatsApp inválido. Use DDD + número")
    .refine((v) => phoneRegex.test(v.replace(/\s/g, "")) || v.replace(/\D/g, "").length >= 10, {
      message: "Formato de WhatsApp inválido",
    }),
  email: z
    .string()
    .email("E-mail inválido")
    .optional()
    .or(z.literal("")),
  notes: z.string().max(500, "Observações muito longas").optional(),
  acceptedPolicy: z.boolean().refine((v) => v === true, {
    message: "É necessário aceitar a política de cancelamento",
  }),
});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;

export const adminLoginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "Informe a senha"),
});

export type AdminLoginValues = z.infer<typeof adminLoginSchema>;

export const serviceFormSchema = z.object({
  name: z.string().min(2, "Nome obrigatório"),
  description: z.string().min(5, "Descrição obrigatória"),
  price: z.coerce.number().min(0, "Preço inválido"),
  durationMinutes: z.coerce.number().min(15, "Duração mínima de 15 min"),
  bufferMinutes: z.coerce.number().min(0),
  active: z.boolean(),
});

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;

export const optionFormSchema = z.object({
  name: z.string().min(2, "Nome obrigatório"),
  description: z.string().optional(),
  priceAdjustment: z.coerce.number().min(0),
  durationAdjustmentMinutes: z.coerce.number().min(0),
  active: z.boolean(),
  serviceIds: z.array(z.string()),
});

export type OptionFormValues = z.infer<typeof optionFormSchema>;

export const blockFormSchema = z
  .object({
    startDate: z.string().min(1, "Data inicial obrigatória"),
    startTime: z.string().min(1, "Horário inicial obrigatório"),
    endDate: z.string().min(1, "Data final obrigatória"),
    endTime: z.string().min(1, "Horário final obrigatório"),
    reason: z.string().min(2, "Motivo obrigatório"),
    notes: z.string().optional(),
  })
  .refine(
    (data) => {
      const start = new Date(`${data.startDate}T${data.startTime}`);
      const end = new Date(`${data.endDate}T${data.endTime}`);
      return end > start;
    },
    { message: "O fim deve ser após o início", path: ["endTime"] }
  );

export type BlockFormValues = z.infer<typeof blockFormSchema>;

export const adminAppointmentSchema = z.object({
  customerId: z.string().optional(),
  customerName: z.string().min(3, "Nome obrigatório"),
  customerPhone: z.string().min(10, "WhatsApp obrigatório"),
  customerEmail: z.string().optional(),
  serviceId: z.string().min(1, "Selecione um serviço"),
  optionIds: z.array(z.string()),
  date: z.string().min(1, "Data obrigatória"),
  startTime: z.string().min(1, "Horário obrigatório"),
  durationMinutes: z.coerce.number().min(15),
  totalPrice: z.coerce.number().min(0),
  status: z.enum([
    "pending_payment",
    "confirmed",
    "completed",
    "cancelled",
    "expired",
    "no_show",
  ]),
  notes: z.string().optional(),
});

export type AdminAppointmentValues = z.infer<typeof adminAppointmentSchema>;

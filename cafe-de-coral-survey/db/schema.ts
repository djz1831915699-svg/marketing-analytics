import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const responses = sqliteTable("survey_responses", {
 id:text("id").primaryKey(),
 version:text("version").notNull(),
 mode:text("mode").notNull(),
 store:text("store").notNull(),
 group:integer("experiment_group").notNull(),
 meal:integer("meal_index").notNull(),
 createdAt:text("created_at").notNull(),
 submittedAt:text("submitted_at"),
 answers:text("answers_json"),
 segment:text("customer_segment"),
 duration:integer("duration_seconds"),
 receipt:text("receipt"),
 gender:text("gender")
});

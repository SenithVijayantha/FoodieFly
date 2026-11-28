import { unlink } from "node:fs/promises";
import { AppError } from "../../common/app-error.js";
import FoodModel, { type Food } from "./food.model.js";

export async function add(input: Food) {
  await FoodModel.create(input);
}

export function list() {
  return FoodModel.find().lean().exec();
}

export async function remove(id: string) {
  const food = await FoodModel.findById(id);
  if (!food) throw new AppError(404, "Food item not found");
  void unlink(`./uploads/${food.image}`).catch(error => console.error(error));
  await FoodModel.findByIdAndDelete(id);
}

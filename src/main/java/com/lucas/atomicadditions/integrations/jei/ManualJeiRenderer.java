package com.lucas.atomicadditions.integrations.jei;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import com.lucas.atomicadditions.recipes.AtomicAMRRecipe;
import com.lucas.atomicadditions.recipes.AtomicActivatedCrystalRecipe;
import com.lucas.atomicadditions.recipes.AtomicRecipeSerializers;
import com.lucas.atomicadditions.compat.patchouli.ManualRecipeData.Layout;
import mekanism.api.recipes.PressurizedReactionRecipe;
import mezz.jei.api.gui.IRecipeLayoutDrawable;
import mezz.jei.api.recipe.RecipeType;
import mezz.jei.api.runtime.IJeiRuntime;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.crafting.RecipeHolder;
import mekanism.api.MekanismAPI;
import net.minecraft.world.item.ItemStack;
import net.minecraft.core.registries.BuiltInRegistries;

/** Displays the same category and slots that JEI uses for a manual entry. */
public final class ManualJeiRenderer {
    private static IJeiRuntime runtime;
    private static final Map<String, Optional<IRecipeLayoutDrawable<?>>> layouts = new HashMap<>();

    private ManualJeiRenderer() {}

    public static void setRuntime(IJeiRuntime value) {
        runtime = value;
        layouts.clear();
    }

    public static void clear() {
        runtime = null;
        layouts.clear();
    }

    public static boolean draw(String key, Layout selected, GuiGraphics graphics, int x, int y, int mouseX, int mouseY) {
        if (runtime == null) return false;
        ItemStack source = key.equals("activation") && !selected.inputs().isEmpty()
                && !selected.inputs().get(0).items().isEmpty()
                ? selected.inputs().get(0).items().get(0) : ItemStack.EMPTY;
        String cacheKey = source.isEmpty() ? key : key + "/" + BuiltInRegistries.ITEM.getKey(source.getItem());
        var layout = layouts.computeIfAbsent(cacheKey, unused -> find(key, source));
        if (layout.isEmpty()) return false;
        var drawable = layout.get();
        var rect = drawable.getRect();
        float scale = Math.min(1F, Math.min(94F / Math.max(1, rect.getWidth()), 50F / Math.max(1, rect.getHeight())));
        float left = x + (100 - rect.getWidth() * scale) / 2F;
        float top = y + 28;
        int mx = (int) ((mouseX - left) / scale);
        int my = (int) ((mouseY - top) / scale);
        drawable.setPosition(0, 0);
        drawable.tick();
        graphics.pose().pushPose();
        try {
            graphics.pose().translate(left, top, 0);
            graphics.pose().scale(scale, scale, 1);
            drawable.drawRecipe(graphics, mx, my);
        } finally {
            graphics.pose().popPose();
        }
        return true;
    }

    private static Optional<IRecipeLayoutDrawable<?>> find(String key, ItemStack source) {
        if (runtime == null) return Optional.empty();
        return runtime.getJeiHelpers().getAllRecipeTypes()
                .filter(type -> {
                    Class<?> cls = type.getRecipeClass();
                    return (key.startsWith("prc/") || key.equals("activation")) && cls == RecipeHolder.class
                            || key.startsWith("amr/") && cls == AtomicAMRRecipe.class
                            || key.equals("activation") && cls == AtomicActivatedCrystalRecipe.class;
                })
                .map(type -> findInType(type, key, source))
                .flatMap(Optional::stream)
                .findFirst();
    }

    private static <T> Optional<IRecipeLayoutDrawable<?>> findInType(RecipeType<T> type, String key, ItemStack source) {
        var manager = runtime.getRecipeManager();
        return manager.createRecipeLookup(type).get().filter(recipe -> {
            if (key.startsWith("prc/") && recipe instanceof RecipeHolder<?> holder) {
                return holder.value() instanceof PressurizedReactionRecipe && key.equals("prc/" + holder.id());
            }
            if (key.startsWith("amr/") && recipe instanceof AtomicAMRRecipe r) {
                return key.equals("amr/" + MekanismAPI.CHEMICAL_REGISTRY.getKey(r.getOutput()));
            }
            Object value = recipe instanceof RecipeHolder<?> holder ? holder.value() : recipe;
            return key.equals("activation") && value instanceof AtomicActivatedCrystalRecipe r
                    && r.getOperation() == AtomicRecipeSerializers.Operation.ACTIVATE
                    && (source.isEmpty() || r.getItemInput().getRepresentations().stream()
                            .anyMatch(stack -> ItemStack.isSameItemSameComponents(stack, source)));
        }).findFirst().flatMap(recipe -> manager.createRecipeLayoutDrawable(
                manager.getRecipeCategory(type), recipe,
                runtime.getJeiHelpers().getFocusFactory().getEmptyFocusGroup()))
                .map(layout -> (IRecipeLayoutDrawable<?>) layout);
    }
}

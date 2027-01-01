package com.lucas.atomicadditions.integrations.jei;

import com.lucas.atomicadditions.AtomicAdditions;
import com.lucas.atomicadditions.item.ActivatedCrystalItem;
import com.lucas.atomicadditions.recipes.AtomicActivatedCrystalRecipe;
import com.lucas.atomicadditions.recipes.AtomicRecipeSerializers;
import com.lucas.atomicadditions.recipes.AtomicRecipes;
import mekanism.client.jei.MekanismJEI;
import mezz.jei.api.IModPlugin;
import mezz.jei.api.JeiPlugin;
import mezz.jei.api.constants.VanillaTypes;
import mezz.jei.api.helpers.IGuiHelper;
import mezz.jei.api.ingredients.subtypes.IIngredientSubtypeInterpreter;
import mezz.jei.api.registration.IRecipeCatalystRegistration;
import mezz.jei.api.registration.IRecipeCategoryRegistration;
import mezz.jei.api.registration.IRecipeRegistration;
import mezz.jei.api.registration.ISubtypeRegistration;
import mezz.jei.api.runtime.IJeiRuntime;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;

import java.util.ArrayList;
import java.util.List;

@JeiPlugin
public class AtomicAdditionsJEIPlugin implements IModPlugin {

    private static final ResourceLocation UID =
            ResourceLocation.fromNamespaceAndPath(
                    AtomicAdditions.MODID,
                    "jei_plugin"
            );

    @Override
    public ResourceLocation getPluginUid() {
        return UID;
    }

    @Override
    public void registerItemSubtypes(
            ISubtypeRegistration registration
    ) {
        registration.registerSubtypeInterpreter(
                VanillaTypes.ITEM_STACK,
                AtomicAdditions.ACTIVATED_CRYSTAL.get(),
                (ingredient, context) -> {
                    CompoundTag tag =
                            ingredient.getTag();

                    if (tag != null &&
                            tag.contains(
                                    ActivatedCrystalItem
                                            .SOURCE_CRYSTAL_TAG
                            )) {
                        return tag.getString(
                                ActivatedCrystalItem
                                        .SOURCE_CRYSTAL_TAG
                        );
                    }

                    return IIngredientSubtypeInterpreter.NONE;
                }
        );
    }

    @Override
    public void registerCategories(
            IRecipeCategoryRegistration registration
    ) {
        IGuiHelper guiHelper =
                registration
                        .getJeiHelpers()
                        .getGuiHelper();

        registration.addRecipeCategories(
                new AtomicAMRRecipeCategory(
                        guiHelper
                ),
                new AtomicActivatedCrystalRecipeCategory(
                        guiHelper
                )
        );
    }

    @Override
    public void registerRecipes(
            IRecipeRegistration registration
    ) {
        registration.addRecipes(
                MekanismJEI.recipeType(
                        AtomicAMRRecipeCategory.TYPE
                ),
                AtomicRecipes.AMR_RECIPES
                        .getRecipesForJEI()
        );

        registration.addRecipes(
                MekanismJEI.recipeType(
                        AtomicActivatedCrystalRecipeCategory.TYPE
                ),
                AtomicActivatedCrystalRecipe
                        .getGeneratedRecipes()
        );
    }

    @Override
    public void onRuntimeAvailable(
            IJeiRuntime runtime
    ) {
        ManualJeiRenderer.setRuntime(runtime);
        runtime.getIngredientManager().removeIngredientsAtRuntime(
                VanillaTypes.ITEM_STACK,
                List.of(new ItemStack(AtomicAdditions.ADVANCEMENT_ICON.get()))
        );

        runtime.getRecipeManager().hideRecipeCategory(
                MekanismJEI.recipeType(
                        AtomicActivatedCrystalRecipeCategory.TYPE
                )
        );
        List<ItemStack> activatedCrystals =
                new ArrayList<>();

        for (
                AtomicActivatedCrystalRecipe recipe :
                AtomicActivatedCrystalRecipe
                        .getGeneratedRecipes()
        ) {
            if (recipe.getOperation() !=
                    AtomicRecipeSerializers.Operation.ACTIVATE) {
                continue;
            }

            if (recipe.getItemInput()
                    .getRepresentations()
                    .isEmpty()) {
                continue;
            }

            ItemStack output =
                    recipe.getOutputDefinition()
                            .get(0)
                            .copy();

            output.setCount(1);

            ResourceLocation sourceId =
                    BuiltInRegistries.ITEM.getKey(
                            recipe.getItemInput()
                                    .getRepresentations()
                                    .get(0)
                                    .getItem()
                    );

            ActivatedCrystalItem.setSourceCrystal(
                    output,
                    sourceId
            );

            activatedCrystals.add(output);
        }

        if (!activatedCrystals.isEmpty()) {
            runtime.getIngredientManager()
                    .addIngredientsAtRuntime(
                            VanillaTypes.ITEM_STACK,
                            activatedCrystals
                    );
        }
    }

    @Override
    public void onRuntimeUnavailable() {
        ManualJeiRenderer.clear();
    }

    @Override
    public void registerRecipeCatalysts(
            IRecipeCatalystRegistration registration
    ) {
        registration.addRecipeCatalyst(
                AtomicAdditions.CASING_ITEM.get(),
                MekanismJEI.recipeType(
                        AtomicAMRRecipeCategory.TYPE
                )
        );

        registration.addRecipeCatalyst(
                AtomicAdditions.CASING_PORT_ITEM.get(),
                MekanismJEI.recipeType(
                        AtomicAMRRecipeCategory.TYPE
                )
        );
    }
}

import java.util.Scanner;

public class Main {

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int idade = sc.nextInt();
        String categoria;                 // existe no método todo
        if (idade >= 18) {
            categoria = "adulto";         // só atribui
        } else {
            categoria = "menor";
        }
        System.out.println("Categoria: " + categoria);
    }
}
